/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ NAVIGATION DU TÉLÉPHONE — MENU EN TIROIR, RETOUR VIVANT, BARRE D'ONGLETS   ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Trois demandes du porteur, une même cause : la maquette de 390 px dessine la
 * navigation, elle ne la fait pas marcher.
 *
 *   1. « Les options du sidebar s'affichent en listes en haut. Je ne veux pas ça.
 *      Plutôt en drawer et un bouton menu à côté du logo. » → la rangée de pastilles de
 *      l'accueil disparaît, et un bouton menu (`BoutonMenuMobile`) ouvre un tiroir. Le
 *      même bouton est posé dans l'en-tête de chaque page à titre.
 *   2. « Les boutons Back ne marchent pas sur mobile. » → les flèches dessinées en
 *      `<span>` deviennent des boutons qui reviennent à la page précédente (ou à la liste
 *      du module, en lien profond).
 *   3. « Sur cette page ne s'affiche pas la bottom tab bar. » → la barre est maintenant
 *      posée une fois, au bas de l'application (`BarreOngletsMobile`) ; les cadres qui
 *      dessinent déjà la leur la marquent, pour qu'elle ne soit pas doublée.
 *
 * Chaque transformation est ancrée sur la structure ; sans le motif (cadre
 * d'ordinateur, autre écran), elle ne fait rien.
 */
import { changerBalise, NU } from './outils-lot-e.mjs';
import { finElement } from './reseau-vivant.mjs';

// ─── 1. Le retour vivant ─────────────────────────────────────────────────────

/** Le repli d'un lien profond : la liste du module où l'on se trouve. */
const REPLI_RETOUR = {
  A12: '/accueil',
  E02: '/agenda',
  E04: '/agenda',
  H02: '/entraide',
  H08: '/entraide',
  K02: '/accueil',
};

const FLECHE_RETOUR =
  /<span style=\{\{ width: "40px", height: "40px", borderRadius: "999px"[^>]*><svg[^>]*><path d="m15 18-6-6 6-6" \/><\/svg><\/span>/;

export const RETOUR_MOBILE_VIVANT = {
  screens: Object.keys(REPLI_RETOUR),
  nom: 'RETOUR_MOBILE_VIVANT',
  why: 'La flèche de retour du téléphone devient un bouton qui revient en arrière.',
  provides: [],
  apply(jsx, { section } = {}) {
    const repli = REPLI_RETOUR[section];
    if (repli === undefined) return { jsx, applied: false };
    const m = FLECHE_RETOUR.exec(jsx);
    if (m === null) return { jsx, applied: false };
    const neuf = changerBalise(jsx, m.index, 'BoutonRetour', `repli="${repli}" nom="Retour"`, NU);
    return neuf === null ? { jsx, applied: false } : { jsx: neuf, applied: true };
  },
};

// ─── 2. Le menu en tiroir ────────────────────────────────────────────────────

/** L'en-tête à titre : `padding … 16px) 16px 0`, un titre (`<h1>` ou texte en gras) en premier élément. */
const ENTETE_TITRE =
  /(<div style=\{\{ padding: "calc\(env\(safe-area-inset-top, 0px\) \+ 16px\) 16px 0", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0" \}\}>)(?=<h1 |<span style=\{\{ fontSize: "2\d{1}px")/;

/** Le logo de l'accueil : une pastille de 34 px, avant le nom de la marque. */
const LOGO_ACCUEIL =
  /<div style=\{\{ width: "34px", height: "34px", borderRadius: "11px", background: "#0F5C48"/;

export const MENU_TIROIR_MOBILE = {
  screens: ['*'],
  nom: 'MENU_TIROIR_MOBILE',
  why: 'Un bouton menu ouvre le tiroir de navigation dans l’en-tête du téléphone.',
  provides: [],
  apply(jsx) {
    // Pas de cadre mobile ici (ordinateur) : rien à faire.
    if (!jsx.includes('safe-area-inset-top')) return { jsx, applied: false };
    if (jsx.includes('<BoutonMenuMobile')) return { jsx, applied: false };
    if (ENTETE_TITRE.test(jsx)) {
      return { jsx: jsx.replace(ENTETE_TITRE, '$1<BoutonMenuMobile />'), applied: true };
    }
    const logo = LOGO_ACCUEIL.exec(jsx);
    if (logo !== null) {
      return {
        jsx: `${jsx.slice(0, logo.index)}<BoutonMenuMobile />${jsx.slice(logo.index)}`,
        applied: true,
      };
    }
    return { jsx, applied: false };
  },
};

/** La rangée de pastilles « Fil d'actualité · Guides · Réseaux · Villes » de l'accueil : retirée. */
export const ACCUEIL_SANS_PASTILLES = {
  screens: ['A01'],
  nom: 'ACCUEIL_SANS_PASTILLES',
  why: 'Les rubriques ne s’affichent plus en liste en haut : elles sont dans le tiroir.',
  provides: [],
  apply(jsx) {
    const boucle = jsx.indexOf('(mTabs ?? []).map(');
    if (boucle < 0) return { jsx, applied: false };
    const debut = jsx.lastIndexOf('<div style={{ display: "flex", gap: "6px"', boucle);
    if (debut < 0) return { jsx, applied: false };
    const fin = finElement(jsx, debut);
    if (fin === -1) return { jsx, applied: false };
    return { jsx: jsx.slice(0, debut) + jsx.slice(fin), applied: true };
  },
};

// ─── 3. La barre d'onglets : marquer celles que les cadres dessinent déjà ────

const BARRE_DESSINEE =
  '<div style={{ position: "sticky", flexShrink: "0", bottom: "0", zIndex: 10, background: "#fff", borderTop: "1px solid #E6EBE9", padding: "6px 8px calc(env(safe-area-inset-bottom, 0px) + 24px)", display: "grid", gridTemplateColumns: "repeat(5,1fr)" }}>';

export const MARQUEUR_BARRE_ONGLETS = {
  screens: ['*'],
  nom: 'MARQUEUR_BARRE_ONGLETS',
  why: 'Les cadres qui dessinent déjà la barre d’onglets la marquent : la barre globale ne la double pas.',
  provides: [],
  apply(jsx) {
    if (!jsx.includes(BARRE_DESSINEE)) return { jsx, applied: false };
    return {
      jsx: jsx
        .split(BARRE_DESSINEE)
        .join(BARRE_DESSINEE.replace('<div ', '<div data-barre-onglets="" ')),
      applied: true,
    };
  },
};

export const ADAPTATIONS_NAVIGATION_MOBILE = [
  RETOUR_MOBILE_VIVANT,
  ACCUEIL_SANS_PASTILLES,
  MENU_TIROIR_MOBILE,
  MARQUEUR_BARRE_ONGLETS,
];

export const AJOUTS_NAVIGATION_MOBILE = {
  BoutonMenuMobile: '@/components/navigation/tiroir-menu-mobile',
  BoutonRetour: '@/components/services/bouton-retour',
};
