/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ COMPTE · MOBILE — LA RANGÉE DE RUBRIQUES DEVIENT DE VRAIS LIENS, PARTOUT     ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur : « Les menus en liste sur la page compte ne marchent pas ? » La maquette mobile dessine, sur K01, K03 et
 * K04 seulement, une rangée de pastilles en `<span>` (inertes) ; K05 à K10 n'en dessinent aucune.
 *
 *   · K01, K03, K04 : la rangée de `<span>` est REMPLACÉE par `NavCompteMobile` ;
 *   · K05 à K10     : `NavCompteMobile` se pose juste sous le titre.
 *
 * Seul le cadre de téléphone est touché : il se reconnaît à la marge de zone sûre de son en-tête, que le cadre d'ordinateur n'a pas.
 */
import { finElement } from './reseau-vivant.mjs';

const RANGEE =
  '<div style={{ display: "flex", gap: "6px", padding: "10px 16px", overflowX: "auto", flexShrink: "0" }} tabIndex={0}>';
const NAV = '<NavCompteMobile />';

export const COMPTE_NAV_MOBILE = {
  screens: ['K01', 'K03', 'K04', 'K05', 'K06', 'K07', 'K08', 'K09', 'K10'],
  nom: 'COMPTE_NAV_MOBILE',
  why: 'Sur téléphone, les rubriques du compte sont de vrais liens, avec la rubrique courante en vert, sur toutes les pages du compte.',
  provides: [],
  apply(jsx) {
    // Le cadre de téléphone se reconnaît à la marge de zone sûre de son en-tête, ou au bouton de menu que les adaptations
    // de navigation y posent (cette adaptation passe EN DERNIER, après elles).
    const telephone = jsx.includes('safe-area-inset-top') || jsx.includes('<BoutonMenuMobile />');
    if (!telephone || jsx.includes(NAV)) return { jsx, applied: false };
    const debut = jsx.indexOf(RANGEE);
    if (debut !== -1) {
      const fin = finElement(jsx, debut);
      if (fin === -1) return { jsx, applied: false };
      return { jsx: `${jsx.slice(0, debut)}${NAV}${jsx.slice(fin)}`, applied: true };
    }
    // Pas de rangée dessinée : on la pose sous l'EN-TÊTE, c'est-à-dire la `<div>` qui porte le `<h1>` (un bouton peut
    // suivre le titre dans cette `<div>` : on ne peut donc pas chercher « </h1></div> »).
    // (Le titre n'est pas encore un `<h1>` à ce stade : il l'est promu après. On s'ancre sur le bouton de menu.)
    const bouton = jsx.indexOf('<BoutonMenuMobile />');
    const entete = bouton === -1 ? -1 : jsx.lastIndexOf('<div ', bouton);
    const fin = entete === -1 ? -1 : finElement(jsx, entete);
    if (fin === -1) return { jsx, applied: false };
    return { jsx: `${jsx.slice(0, fin)}${NAV}${jsx.slice(fin)}`, applied: true };
  },
};

export const ADAPTATIONS_COMPTE_NAV_MOBILE = [COMPTE_NAV_MOBILE];

export const AJOUTS_COMPTE_NAV_MOBILE = {
  NavCompteMobile: '@/components/compte/nav-compte-mobile',
};
