'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { CommunitiesResponse } from '@app/shared';
import { hasAccessToken, resumeSession } from '@/lib/api/index';
import { fetchCommunities, joinCommunity, type CommunityFilters } from './api';
import { discoversFrom, myNetsFrom } from './from-api';
import { useListeAPages } from '@/lib/use-liste-pages';
import { echecDe, type ReseauEchec } from './echec';
import type { A07Data, DiscoverView, MyNetView } from '../a07/data';
import { netFiltersFor, shortcuts } from '../a07/data';
import { panelReseaux, rail } from './chrome';

/**
 * L'ÉTAT DE A07 — « Réseaux ».
 *
 * ── UNE SEULE ROUTE, ET C'EST VOULU ────────────────────────────────────────
 *
 * `GET /communities` rend les cinq blocs de l'écran d'un coup : mes réseaux, mes
 * invitations, mes demandes en attente, la découverte paginée, et le seuil de
 * création. Les découper en cinq appels ferait cinq allers-retours pour une page
 * qui n'en demande qu'un — et surtout, `creationGate` serait alors lu à part,
 * donc susceptible de vieillir pendant que la liste se recharge.
 *
 * ── CE QU'IL NE FAIT PAS DU NIVEAU ─────────────────────────────────────────
 *
 * Aucun `if (level === 'L1')`. Le bouton « Créer » suit `creationGate.canCreate`,
 * que le SERVEUR recalcule à chaque requête — donc il ne peut pas périmer comme
 * une copie gardée le ferait. Et si le bouton est montré à tort, c'est le
 * `403 LEVEL_REQUIRED` de A10 qui portera l'invitation de §7.3.
 *
 * ── LE JETON ───────────────────────────────────────────────────────────────
 *
 * Il appelle `resumeSession()` une fois au montage, et c'est tout. Le jeton
 * d'accès vit en mémoire et meurt avec l'onglet ; le cookie de rafraîchissement
 * dure trente jours. Sans cette reprise, le premier `GET /communities` partirait
 * sans en-tête sur une session parfaitement bonne. Rien n'entre dans
 * `localStorage`.
 */
export interface ReseauxEtat {
  readonly pret: boolean;
  readonly chargement: boolean;
  readonly echec: ReseauEchec | null;
  readonly reponse: CommunitiesResponse | null;
  readonly data: A07Data;
  readonly myNets: readonly MyNetView[];
  readonly discover: readonly DiscoverView[];
  /**
   * La phrase du seuil, composée à partir des NOMBRES que le serveur donne.
   *
   * §2.2 veut « Les réseaux d'intérêt ouvrent à partir de 50 membres à Lyon
   * (34 aujourd'hui) » : le back envoie `required`, `current` et `cityName`
   * plutôt qu'un texte à trous, et c'est ici qu'on l'assemble. `null` quand la
   * création est ouverte — il n'y a alors rien à expliquer.
   */
  readonly seuilPhrase: string | null;
  readonly rejoindre: (slug: string) => Promise<void>;
  readonly recharger: () => void;
}

/** La taille d'une page de « Mes réseaux » (le serveur plafonne à 50). */
const TAILLE_PAGE = 20;

export function useReseaux(filters: CommunityFilters = {}, kindFilter = 0): ReseauxEtat {
  const router = useRouter();
  const [reponse, setReponse] = useState<CommunitiesResponse | null>(null);
  const [chargement, setChargement] = useState(true);
  const [pret, setPret] = useState(false);
  const [echec, setEchec] = useState<ReseauEchec | null>(null);
  const [tick, setTick] = useState(0);

  /**
   * La reprise de session ne doit partir QU'UNE FOIS.
   *
   * Sous `StrictMode`, React monte deux fois en développement. Deux
   * `resumeSession()` concurrents, c'est deux `POST /auth/refresh` — et le jeton
   * de rafraîchissement TOURNE à chaque usage : le second présenterait un jeton
   * déjà consommé, que la détection de rejeu traite en coupant la chaîne.
   */
  const reprise = useRef<Promise<boolean> | null>(null);

  const cle = JSON.stringify(filters);

  useEffect(() => {
    const ac = new AbortController();
    let vivant = true;
    setChargement(true);

    void (async () => {
      try {
        if (!hasAccessToken()) {
          reprise.current ??= resumeSession();
          await reprise.current;
        }
        // « Mes réseaux » est paginé (lot S3A) : la première page, et `mineNextCursor` pour la suite.
        const r = await fetchCommunities(
          { ...(JSON.parse(cle) as CommunityFilters), mineLimit: String(TAILLE_PAGE) },
          ac.signal,
        );
        if (!vivant) return;
        setReponse(r);
        setEchec(null);
      } catch (e) {
        if (ac.signal.aborted || !vivant) return;
        setEchec(echecDe(e));
      } finally {
        if (vivant) {
          setChargement(false);
          setPret(true);
        }
      }
    })();

    return () => {
      vivant = false;
      ac.abort();
    };
  }, [cle, tick]);

  /**
   * « VOIR PLUS » (lot S3A), deux fois : la suite de « Mes réseaux » (`mineNextCursor`, la découverte
   * n'est pas relue) et celle de « Découvrir » (`discover.nextCursor`, avec les mêmes filtres). Les pages
   * ajoutées sont oubliées quand le filtre change ou quand on recharge (rejoindre).
   */
  const cleListes = `${cle}|${String(tick)}`;
  const suiteMine = useListeAPages({
    cle: cleListes,
    initiaux: reponse?.mine ?? [],
    curseurInitial: reponse?.mineNextCursor ?? null,
    identifiant: (c) => c.id,
    charger: async (curseur, signal) => {
      const r = await fetchCommunities(
        {
          ...(JSON.parse(cle) as CommunityFilters),
          mineLimit: String(TAILLE_PAGE),
          mineCursor: curseur,
        },
        signal,
      );
      return { items: r.mine, nextCursor: r.mineNextCursor };
    },
  });
  const suiteDecouverte = useListeAPages({
    cle: cleListes,
    initiaux: reponse?.discover.items ?? [],
    curseurInitial: reponse?.discover.nextCursor ?? null,
    identifiant: (c) => c.id,
    charger: async (curseur, signal) => {
      // `mineLimit: 1` : la route relit « Mes réseaux » à chaque appel, autant n'en lire qu'un.
      const r = await fetchCommunities(
        { ...(JSON.parse(cle) as CommunityFilters), cursor: curseur, mineLimit: '1' },
        signal,
      );
      return r.discover;
    },
  });
  const myNets = useMemo(() => myNetsFrom(suiteMine.items), [suiteMine.items]);
  const discover = useMemo(() => discoversFrom(suiteDecouverte.items), [suiteDecouverte.items]);

  const seuilPhrase = useMemo(() => {
    const g = reponse?.creationGate;
    if (g === undefined || g.canCreate) return null;
    if (g.cityName === null) {
      return 'Renseignez votre ville pour créer un réseau d’intérêt.';
    }
    /**
     * LA PHRASE DU SEUIL (« ouvrent à partir de 50 membres à Cotonou (4 aujourd'hui) ») N'EST
     * PLUS AFFICHÉE. Le porteur : « Pas besoin de ceci sur /reseaux. » Le serveur applique
     * toujours le seuil (`creationGate`) et refuse la création sous le seuil ; seule
     * l'explication est retirée de la page.
     */
    return null;
  }, [reponse]);

  /**
   * Rejoindre — ou DEMANDER. La route est la même, le serveur tranche.
   *
   * On ne met PAS à jour la liste à la main d'après ce qu'on croit avoir fait :
   * la réponse dit `myStatus` (`ACTIVE` ou `PENDING`), et le seul état qui
   * compte ensuite est celui que `GET /communities` renverra. On recharge donc,
   * plutôt que de peindre un « Rejoint » qui pourrait être faux.
   */
  /**
   * LES RÉSEAUX DONT L'APPEL EST PARTI, pas encore revenus dans la liste rechargée : leur bouton dit « Envoi… » tout de
   * suite. Défaut relevé : au clic sur « Rejoindre » ou « Demander », RIEN ne changeait avant la fin du rechargement
   * (et, pour une demande en attente, jamais) — le membre recliquait, sans savoir si c'était parti.
   * Vidé quand la liste rechargée arrive (`reponse` change), ou tout de suite si l'appel est refusé.
   */
  const [enVol, setEnVol] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    setEnVol((s) => (s.size === 0 ? s : new Set()));
  }, [reponse]);

  const rejoindre = useCallback(async (slug: string) => {
    setEnVol((s) => new Set(s).add(slug));
    try {
      await joinCommunity(slug);
      setTick((t) => t + 1);
    } catch (e) {
      setEnVol((s) => {
        const reste = new Set(s);
        reste.delete(slug);
        return reste;
      });
      setEchec(echecDe(e));
    }
  }, []);

  /** La découverte telle qu'on l'AFFICHE : les cartes dont l'appel est en vol passent sur « Envoi… », éteintes. */
  const discoverAffichee = useMemo(
    () =>
      discover.map((d) =>
        enVol.has(d.slug)
          ? { ...d, cta: 'Envoi…', btnBg: '#F2F5F4', btnFg: '#8A958F', pending: true }
          : d,
      ),
    [discover, enVol],
  );
  const discoverRef = useRef(discoverAffichee);
  discoverRef.current = discoverAffichee;

  /**
   * LE GESTE DU BOUTON D'UNE CARTE DE « DÉCOUVRIR » — trois mots, deux issues.
   *
   * Le cadre ne sait pas quoi faire d'« Ouvrir » : c'est ici qu'on tranche, parce
   * que c'est ici qu'on a le routeur et le rechargement. « Rejoindre » et
   * « Demander » passent par la MÊME route, et c'est le serveur qui décide de
   * l'état obtenu — voir `rejoindre` juste au-dessus.
   *
   * Le `void` est explicite : `onClick` attend un gestionnaire SYNCHRONE, et lui
   * passer une promesse laisserait un rejet non traité (`no-misused-promises`).
   * Les refus sont déjà portés par `echec`, que la page affiche.
   */
  const ouvrirOuRejoindre = useCallback(
    (slug: string, joined: boolean) => {
      if (joined) {
        router.push(`/reseaux/${encodeURIComponent(slug)}`);
        return;
      }
      // Demande déjà envoyée, ou appel en vol : un second clic ne ferait que rappeler la même route.
      if (discoverRef.current.find((d) => d.slug === slug)?.pending === true) return;
      void rejoindre(slug);
    },
    [rejoindre, router],
  );

  const data: A07Data = useMemo(
    () => ({
      rail,
      shortcuts,
      panelReseaux,
      netFilters: netFiltersFor(kindFilter),
      myNets,
      discover: discoverAffichee,
      plusMesReseaux: suiteMine.plus,
      plusDecouverte: suiteDecouverte.plus,
      onRejoindre: ouvrirOuRejoindre,
      seuil: seuilPhrase,
    }),
    [
      myNets,
      discoverAffichee,
      kindFilter,
      ouvrirOuRejoindre,
      seuilPhrase,
      suiteMine.plus,
      suiteDecouverte.plus,
    ],
  );

  return {
    pret,
    chargement,
    echec,
    reponse,
    data,
    myNets,
    discover: discoverAffichee,
    seuilPhrase,
    rejoindre,
    recharger: useCallback(() => setTick((t) => t + 1), []),
  };
}
