'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ LE MENU DE « COMPTE » SUR TÉLÉPHONE — DES LIENS, SUR TOUTES LES PAGES       ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur : « Les menus en liste sur la page compte ne marchent pas ? »
 *
 * MESURÉ : sur ordinateur, le rail du compte est fait de liens. Sur téléphone, la maquette dessine une rangée de
 * pastilles (Profil, Vérification, Sécurité…) en `<span>` — donc inertes — sur trois pages seulement (profil,
 * vérification, sécurité) ; les cinq autres (contacts, enregistrés, abonnement, notifications, données) n'en avaient pas
 * du tout, et on n'en sortait que par le tiroir.
 *
 * Cette rangée est la même partout : une pastille par rubrique, un LIEN, la rubrique courante en vert (celle que
 * l'adresse désigne). Elle défile en travers ; la pastille courante est ramenée en vue à l'ouverture, pour qu'on ne la
 * cherche pas hors de l'écran. Les couleurs et les mesures sont celles des pastilles de la maquette.
 */
const RUBRIQUES: readonly { readonly href: string; readonly libelle: string }[] = [
  { href: '/compte/profil', libelle: 'Profil' },
  { href: '/compte/verification', libelle: 'Vérification' },
  { href: '/compte/securite', libelle: 'Sécurité' },
  { href: '/compte/contacts', libelle: 'Contacts' },
  { href: '/compte/enregistres', libelle: 'Enregistrés' },
  { href: '/compte/abonnement', libelle: 'Abonnement' },
  { href: '/compte/notifications', libelle: 'Notifications' },
  { href: '/compte/donnees', libelle: 'Données' },
];

export function NavCompteMobile() {
  const chemin = usePathname();
  const courant = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    courant.current?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [chemin]);

  return (
    <nav
      aria-label="Rubriques du compte"
      data-nav-compte=""
      style={{ display: 'flex', gap: '6px', padding: '10px 16px', overflowX: 'auto', flexShrink: 0 }}
    >
      {RUBRIQUES.map((r) => {
        const actif = chemin === r.href || chemin.startsWith(`${r.href}/`);
        return (
          <Link
            key={r.href}
            href={r.href}
            ref={actif ? courant : null}
            aria-current={actif ? 'page' : undefined}
            style={{
              height: '36px',
              padding: '0 13px',
              borderRadius: '999px',
              display: 'flex',
              alignItems: 'center',
              fontSize: '12.5px',
              fontWeight: 700,
              whiteSpace: 'nowrap',
              textDecoration: 'none',
              flexShrink: 0,
              background: actif ? '#16785E' : '#fff',
              color: actif ? '#fff' : '#16211D',
              border: actif ? '1px solid #16785E' : '1px solid #E6EBE9',
            }}
          >
            {r.libelle}
          </Link>
        );
      })}
    </nav>
  );
}
