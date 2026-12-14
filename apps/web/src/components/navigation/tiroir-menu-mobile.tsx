'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { ENTREES_ACCUEIL } from '@/components/rail/entrees-accueil';
import { MENUS_RAIL, type EntreeMenu } from '@/components/rail/menus';

/**
 * LE MENU DU TÉLÉPHONE — un bouton à côté du logo, un tiroir à gauche.
 *
 * Le porteur : « les options du sidebar s'affichent en listes en haut. Je ne veux pas ça.
 * Plutôt en drawer et un bouton menu à côté du logo […] sur toutes les autres pages, il
 * faut ajouter aussi l'icône de menu qui affiche les menus de la page affichée en liste,
 * mais fonctionnel cette fois-ci. »
 *
 * Les entrées sont celles du rail d'ordinateur (`rail/menus.ts`) et du menu d'accueil
 * (`rail/entrees-accueil.ts`) : une seule liste pour les deux formes, donc aucune dérive
 * possible entre le tiroir et le rail. La rubrique de la page affichée passe en premier ;
 * toutes les entrées sont de vrais liens.
 */

/** La rubrique du rail qui correspond à l'adresse courante. */
function rubriqueDe(chemin: string): string {
  if (chemin.startsWith('/parcours')) return 'Parcours';
  if (chemin.startsWith('/entraide') || chemin.startsWith('/parrainage')) return 'Entraide';
  if (chemin.startsWith('/services')) return 'Services';
  if (chemin.startsWith('/agenda')) return 'Agenda';
  return 'Accueil';
}

const ORDRE = ['Accueil', 'Parcours', 'Entraide', 'Services', 'Agenda'] as const;

const LIGNE: CSSProperties = {
  height: '46px',
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  padding: '0 12px',
  borderRadius: '14px',
  fontSize: '14.5px',
  textDecoration: 'none',
};

const TITRE_SECTION: CSSProperties = {
  fontSize: '10.5px',
  fontWeight: 700,
  letterSpacing: '1px',
  color: '#8A958F',
  padding: '0 12px 6px',
};

function Ligne({ e, actif }: { readonly e: EntreeMenu; readonly actif: boolean }) {
  return (
    <Link
      href={e.href}
      aria-current={actif ? 'page' : undefined}
      style={{
        ...LIGNE,
        background: actif ? '#E3F0EB' : 'transparent',
        color: actif ? '#0F5C48' : '#16211D',
        fontWeight: actif ? 700 : 500,
      }}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={e.trace} />
      </svg>
      <span style={{ flex: 1 }}>{e.libelle}</span>
    </Link>
  );
}

const MON_ESPACE: readonly EntreeMenu[] = [
  { libelle: 'Messages', href: '/messages', trace: 'M4 5h16v11H9l-5 4z' },
  {
    libelle: 'Notifications',
    href: '/notifications',
    trace: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0',
  },
  {
    libelle: 'Compte',
    href: '/compte',
    trace: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21a7 7 0 0 1 14 0',
  },
];

export function BoutonMenuMobile() {
  const chemin = usePathname() ?? '';
  const [ouvert, setOuvert] = useState(false);
  const [monte, setMonte] = useState(false);

  useEffect(() => {
    setMonte(true);
  }, []);
  // Un clic sur une entrée change l'adresse : le tiroir se referme.
  useEffect(() => {
    setOuvert(false);
  }, [chemin]);
  useEffect(() => {
    if (!ouvert) return;
    const avant = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOuvert(false);
    };
    window.addEventListener('keydown', touche);
    return () => {
      document.body.style.overflow = avant;
      window.removeEventListener('keydown', touche);
    };
  }, [ouvert]);

  const courante = rubriqueDe(chemin);
  const rubriques = [courante, ...ORDRE.filter((r) => r !== courante)];
  const estActif = (href: string) =>
    chemin === href || (href !== '/accueil' && chemin.startsWith(`${href}/`));

  return (
    <>
      <button
        type="button"
        aria-label="Menu"
        aria-expanded={ouvert}
        data-menu-mobile=""
        onClick={() => {
          setOuvert(true);
        }}
        style={{
          width: '40px',
          height: '40px',
          borderRadius: '999px',
          background: '#EEF2F0',
          border: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          cursor: 'pointer',
          color: '#16211D',
        }}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      {monte && ouvert
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex' }}
            >
              <nav
                style={{
                  width: 'min(84vw, 320px)',
                  background: '#fff',
                  height: '100%',
                  overflowY: 'auto',
                  padding:
                    'calc(env(safe-area-inset-top, 0px) + 16px) 12px calc(env(safe-area-inset-bottom, 0px) + 24px)',
                  boxShadow: '8px 0 32px rgba(22,33,29,.18)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '18px',
                }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '0 4px' }}
                >
                  <span
                    style={{
                      flex: 1,
                      fontSize: '19px',
                      fontWeight: 600,
                      color: '#0F5C48',
                      letterSpacing: '-0.5px',
                    }}
                  >
                    Diaspory<span style={{ color: '#E0733A' }}>plus</span>
                  </span>
                  <button
                    type="button"
                    aria-label="Fermer le menu"
                    onClick={() => {
                      setOuvert(false);
                    }}
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '999px',
                      background: '#EEF2F0',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      color: '#16211D',
                    }}
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <path d="M6 6l12 12M18 6 6 18" />
                    </svg>
                  </button>
                </div>
                {rubriques.map((nom) => {
                  const menu = MENUS_RAIL[nom];
                  const entrees = nom === 'Accueil' ? ENTREES_ACCUEIL : menu?.entrees;
                  if (entrees === undefined) return null;
                  return (
                    <div key={nom} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <div style={TITRE_SECTION}>{menu?.titre ?? 'ACCUEIL'}</div>
                      {entrees.map((e) => (
                        <Ligne key={e.href} e={e} actif={estActif(e.href)} />
                      ))}
                    </div>
                  );
                })}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <div style={TITRE_SECTION}>MON ESPACE</div>
                  {MON_ESPACE.map((e) => (
                    <Ligne key={e.href} e={e} actif={estActif(e.href)} />
                  ))}
                </div>
              </nav>
              <button
                type="button"
                aria-label="Fermer le menu"
                onClick={() => {
                  setOuvert(false);
                }}
                style={{
                  flex: 1,
                  background: 'rgba(22,33,29,.45)',
                  border: 'none',
                  cursor: 'pointer',
                }}
              />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
