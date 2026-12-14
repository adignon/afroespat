'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/**
 * LA BARRE D'ONGLETS DU BAS, SUR TOUTES LES PAGES DU TÉLÉPHONE.
 *
 * Elle n'était dessinée que dans une trentaine de cadres, un par un : sur le détail d'une
 * demande d'entraide, entre autres, elle manquait. Elle est maintenant posée UNE fois, au bas
 * de l'application, et se tait là où elle gênerait.
 *
 *   · les cadres qui portent déjà la leur (`data-barre-onglets`) la masquent par CSS
 *     (`globals.css`) — pas de doublon ;
 *   · elle ne s'affiche pas dans une conversation (la saisie du message occupe le bas), ni
 *     dans un composeur ou un formulaire de création, ni dans le lecteur de stories.
 *
 * Collante (`sticky`) en fin de page : elle reste au bas de l'écran sans recouvrir le contenu.
 */

const ONGLETS = [
  { libelle: 'Accueil', href: '/accueil', racines: ['/accueil'], trace: 'M4 11 12 4l8 7v9H4z' },
  {
    libelle: 'Parcours',
    href: '/parcours',
    racines: ['/parcours'],
    trace: 'M5 5h6a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h10',
  },
  {
    libelle: 'Entraide',
    href: '/entraide',
    racines: ['/entraide', '/parrainage'],
    trace: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  },
  {
    libelle: 'Services',
    href: '/services/emploi',
    racines: ['/services'],
    trace: 'M3 7h18v13H3zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
  },
  {
    libelle: 'Compte',
    href: '/compte',
    racines: ['/compte'],
    trace: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21a7 7 0 0 1 14 0',
  },
] as const;

/** Les pages où la barre n'a pas sa place. */
function masquee(chemin: string): boolean {
  if (/^\/messages\/[^/]+/.test(chemin)) return true;
  if (chemin.startsWith('/stories/')) return true;
  return /\/(nouveau|nouvelle|modifier|editer)(\/|$)/.test(chemin);
}

export function BarreOngletsMobile() {
  const chemin = usePathname() ?? '';
  if (masquee(chemin)) return null;
  return (
    <nav
      aria-label="Navigation principale"
      className="barre-onglets-globale lg:hidden"
      style={{
        position: 'sticky',
        bottom: 0,
        zIndex: 10,
        background: '#fff',
        borderTop: '1px solid #E6EBE9',
        padding: '6px 8px calc(env(safe-area-inset-bottom, 0px) + 24px)',
        display: 'grid',
        gridTemplateColumns: 'repeat(5, 1fr)',
      }}
    >
      {ONGLETS.map((o) => {
        const actif = o.racines.some((r) => chemin === r || chemin.startsWith(`${r}/`));
        return (
          <Link
            key={o.libelle}
            href={o.href}
            aria-current={actif ? 'page' : undefined}
            style={{
              textDecoration: 'none',
              height: '54px',
              borderRadius: '14px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
              fontSize: '10px',
              fontWeight: 700,
              color: actif ? '#0F5C48' : '#8A958F',
              background: actif ? '#E3F0EB' : 'transparent',
            }}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={o.trace} />
            </svg>
            {o.libelle}
          </Link>
        );
      })}
    </nav>
  );
}
