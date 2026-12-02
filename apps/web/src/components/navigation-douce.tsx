'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ NAVIGUER SANS RECHARGER LA PAGE : LES LIENS INTERNES SONT DES TRANSITIONS   ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur : « Quand je clique dans les tabs, par exemple, ça recharge toute la page au lieu de recharger la partie qui
 * change. C'est ainsi dans plusieurs pages et fonctionnalités. »
 *
 * Les écrans transcodés des maquettes écrivent leurs liens en `<a href>` ordinaires (onglets, rail, filtres, mois du
 * calendrier…). Un `<a href>` ordinaire fait CHARGER LE DOCUMENT : le navigateur jette la page, relit tout le JavaScript,
 * reprend la session, et l'écran repart de zéro. Seuls les liens écrits avec `next/link` sont des transitions.
 *
 * Plutôt que de reprendre chaque écran, un seul écouteur de clic, posé une fois sur le document, fait de tout lien INTERNE
 * ordinaire une transition du routeur : la coque et l'état de la page restent, seule la partie qui dépend de l'adresse
 * (l'onglet, le filtre) se recalcule.
 *
 * ── CE QUE L'ÉCOUTEUR LAISSE AU NAVIGATEUR ────────────────────────────────────────────────────────────
 *
 *   · un clic déjà traité (`defaultPrevented`) : c'est un `next/link`, ou un bouton qui gère son propre geste ;
 *   · un clic modifié (Ctrl, Cmd, Maj, Alt) ou autre que le bouton principal : « ouvrir dans un nouvel onglet » ;
 *   · `target` autre que `_self`, `download`, un autre site, un schéma `mailto:` / `tel:` ;
 *   · une ancre seule (`#…`) ou la même adresse : rien à naviguer ;
 *   · un lien marqué \`data-document\` : pour qui a vraiment besoin d'un rechargement complet.
 */
export function NavigationDouce() {
  const router = useRouter();

  useEffect(() => {
    const surClic = (e: MouseEvent): void => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const cible = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!(cible instanceof HTMLAnchorElement)) return;
      if (cible.target !== '' && cible.target !== '_self') return;
      if (cible.hasAttribute('download') || cible.hasAttribute('data-document')) return;

      const brut = cible.getAttribute('href') ?? '';
      if (brut === '' || brut.startsWith('#')) return;

      let url: URL;
      try {
        url = new URL(cible.href, window.location.href);
      } catch {
        return;
      }
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;

      e.preventDefault();
      router.push(`${url.pathname}${url.search}${url.hash}`);
    };

    document.addEventListener('click', surClic);
    return () => {
      document.removeEventListener('click', surClic);
    };
  }, [router]);

  return null;
}
