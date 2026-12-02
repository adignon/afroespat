'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { SuiviArrivee, abonnerActivite, lireActivite } from '@/lib/activite-reseau';

/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ LE VOILE DE CHARGEMENT : UNE PAGE QUI CHARGE SE MONTRE EN SQUELETTE         ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur : « Ce qu'on fait actuellement est que ça affiche la page sans données et quelques minutes après les
 * données viennent. Il faut qu'on change complètement ce comportement. »
 *
 * Chaque écran de l'application se dessinait vide, puis se remplissait. Plutôt que de reprendre une trentaine d'écrans
 * un à un, ce voile couvre la page depuis son arrivée jusqu'à ce que ses lectures soient FINIES (voir
 * `lib/activite-reseau.ts` pour la règle exacte), puis se retire en fondu. Le membre voit une forme de page qui
 * charge — jamais une page vide, jamais un rond central (T1 §5).
 *
 * ── CE QUE LE VOILE NE CASSE PAS ───────────────────────────────────────────
 *
 *   · Il est rendu AUSSI côté serveur, visible dès le premier octet : pas de page vide avant l'hydratation. Le HTML
 *     de la page reste dessous, intact — les tests qui lisent la réponse serveur y trouvent toujours leurs mots.
 *   · Le voile ne capte NI le pointeur NI le clavier (`pointer-events: none`, page non `inert`) : il est cosmétique.
 *     Rendre la page `inert` aurait fait perdre les gestes d'un membre (ou d'un test) qui agit dès l'arrivée ; une
 *     action sur une page pas encore chargée est inoffensive. Le voile annonce « Chargement » (`role="status"`).
 *   · Il se lève de toute façon au bout de `PLAFOND_MS` : un réseau mort ne laisse jamais un écran masqué. La page
 *     montre alors ses propres états d'erreur.
 *   · `prefers-reduced-motion` : pas de pulsation, pas de fondu.
 *   · Les fenêtres qui s'ouvrent PAR-DESSUS la page (stories) ne le déclenchent pas : on ne cache pas la page qu'on
 *     vient d'ouvrir une fenêtre au-dessus.
 */

/** Les adresses qui s'ouvrent en fenêtre par-dessus la page courante (créneau `@fenetre`) : jamais de voile. */
const SANS_VOILE: readonly RegExp[] = [/^\/stories(\/|$)/];

/** Durée du fondu de sortie ; au-delà, le voile est retiré du DOM. */
const FONDU_MS = 200;

type Etat = 'visible' | 'sortie' | 'retire';

export function VoileChargement() {
  const chemin = usePathname();
  const [etat, setEtat] = useState<Etat>('visible');
  const activite = useSyncExternalStore(abonnerActivite, lireActivite, lireActivite);

  const exempte = SANS_VOILE.some((r) => r.test(chemin));

  // Nouvelle page : le voile revient. Posé avant l'effet des pages (ce composant précède `children` dans le gabarit),
  // pour que le décompte parte avant leurs premières lectures.
  useEffect(() => {
    if (exempte) {
      setEtat('retire');
      return;
    }
    setEtat('visible');
    const suivi = new SuiviArrivee(Date.now(), lireActivite());
    const minuteur = setInterval(() => {
      if (suivi.termine(Date.now(), lireActivite())) {
        clearInterval(minuteur);
        setEtat('sortie');
      }
    }, 50);
    return () => {
      clearInterval(minuteur);
    };
  }, [chemin, exempte]);

  useEffect(() => {
    if (etat !== 'sortie') return;
    const retrait = setTimeout(() => {
      setEtat('retire');
    }, FONDU_MS);
    return () => {
      clearTimeout(retrait);
    };
  }, [etat]);

  const voile = etat === 'visible' || etat === 'sortie';

  // `activite` n'est lue que pour réveiller le composant : la décision se prend dans l'intervalle ci-dessus.
  void activite;

  if (!voile) return null;
  return (
    <div className="voile-chargement" data-etat={etat} role="status" aria-live="polite" aria-label="Chargement de la page">
      <FormeDePage libelle="Chargement…" />
    </div>
  );
}

/**
 * L'ÉCRAN QUI ATTEND SES DONNÉES, quand il les redemande SANS changer d'adresse (onglet, filtre, recherche).
 *
 * `EcranDonnees` posait une bande « Chargement… » en bas de la fenêtre sur un cadre vide. Il pose maintenant ce
 * squelette à la place. Il n'apparaît qu'après un court délai (`.voile-chargement[data-local]`, dans `globals.css`) : une
 * réponse rapide ne fait pas clignoter la page.
 */
export function VoileLocal({ libelle }: { readonly libelle: string }) {
  return (
    <div className="voile-chargement" data-local="" role="status" aria-live="polite" aria-label={libelle}>
      <FormeDePage libelle={libelle} />
    </div>
  );
}

/**
 * Le squelette plein écran, SANS délai ni fondu d'arrivée : pour les attentes qui précèdent toute la page (vérification
 * de la session de l'équipe). Même silhouette que le voile, à la place du rond d'attente central que T1 §5 interdit.
 */
export function VoileSession({ libelle }: { readonly libelle: string }) {
  return (
    <div className="voile-chargement" role="status" aria-live="polite" aria-label={libelle}>
      <FormeDePage libelle={libelle} />
    </div>
  );
}

/**
 * UNE PAGE QUI REDEMANDE SES DONNÉES (onglet, filtre, mois) NE SE REMPLACE PAS PAR UN SQUELETTE : le rail, l'en-tête et
 * les onglets restent, et un mince trait de progression en haut de la fenêtre dit que la partie qui change charge.
 * Le squelette plein écran est réservé à l'ARRIVÉE sur une page, quand il n'y a encore rien à garder.
 */
export function BarreProgression({ libelle }: { readonly libelle: string }) {
  return (
    <div className="barre-progression" role="status" aria-live="polite" aria-label={libelle}>
      <span className="voile-sr-seul">{libelle}</span>
      <span className="barre-progression-trait" />
    </div>
  );
}

/** La silhouette d'une page : rail, barre haute, cartes, cartes latérales, barre du bas (mobile). */
function FormeDePage({ libelle }: { readonly libelle: string }) {
  return (
    <>
      <span className="voile-sr-seul">{libelle}</span>
      <div className="voile-rail" aria-hidden="true">
        <div className="voile-bloc voile-rond" />
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="voile-bloc voile-ligne-rail" />
        ))}
      </div>
      <div className="voile-colonne" aria-hidden="true">
        <div className="voile-barre">
          <div className="voile-bloc voile-recherche" />
          <div className="voile-bloc voile-pastille" />
        </div>
        <div className="voile-page">
          <div className="voile-contenu">
            <div className="voile-bloc voile-titre" />
            <div className="voile-puces">
              {[0, 1, 2].map((i) => (
                <div key={i} className="voile-bloc voile-puce" />
              ))}
            </div>
            {[0, 1, 2].map((i) => (
              <div key={i} className="voile-carte">
                <div className="voile-entete-carte">
                  <div className="voile-bloc voile-avatar" />
                  <div className="voile-lignes">
                    <div className="voile-bloc voile-texte voile-texte-moyen" />
                    <div className="voile-bloc voile-texte voile-texte-court" />
                  </div>
                </div>
                <div className="voile-bloc voile-texte" />
                <div className="voile-bloc voile-texte voile-texte-long" />
                {i === 0 ? <div className="voile-bloc voile-visuel" /> : null}
                <div className="voile-actions-carte">
                  <div className="voile-bloc voile-action" />
                  <div className="voile-bloc voile-action" />
                </div>
              </div>
            ))}
          </div>
          <div className="voile-lateral">
            {[0, 1].map((i) => (
              <div key={i} className="voile-carte">
                <div className="voile-bloc voile-texte voile-texte-moyen" />
                {[0, 1, 2].map((j) => (
                  <div key={j} className="voile-entete-carte">
                    <div className="voile-bloc voile-avatar voile-avatar-petit" />
                    <div className="voile-lignes">
                      <div className="voile-bloc voile-texte voile-texte-long" />
                      <div className="voile-bloc voile-texte voile-texte-court" />
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="voile-bas" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="voile-bloc voile-icone-bas" />
        ))}
      </div>
    </>
  );
}
