/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ K07 MOBILE · LA MATRICE COMPLÈTE DES NOTIFICATIONS                          ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Relevé aux deux largeurs sur `/compte/notifications` : 47 contrôles sur ordinateur, 10 sur mobile. La maquette mobile
 * dessine QUATRE rangées d'interrupteurs en dur — Sécurité (non désactivable), Mon parcours, Entraide, Réseaux — des
 * `<span>` sans geste, dans une seule carte. L'ordinateur, lui, lit `GET /me/notification-preferences` et offre seize
 * catégories à trois canaux (appli, push, e-mail).
 *
 * La carte des quatre rangées est remplacée par `CategoriesNotificationsMobile` : la MÊME matrice, les MÊMES données
 * (`categories`), les MÊMES gestes. Les heures calmes, le résumé hebdomadaire, l'e-mail et le push qui suivent restent
 * tels quels.
 *
 * Ancrée sur la structure : la carte qui porte « Non désactivable » (la rangée Sécurité) ; sa fin est trouvée en
 * COMPTANT les balises. Sur le cadre d'ordinateur, qui ne dessine pas cette carte, elle ne trouve rien et ne fait rien.
 */
import { finElement } from './reseau-vivant.mjs';

const DEBUT_CARTE = '<div style={{ background: "#fff", border: "1px solid #E6EBE9", borderRadius: "22px", padding: "0 14px';

export const K07_MOBILE_CATEGORIES = {
  screens: ['K07'],
  nom: 'K07_MOBILE_CATEGORIES',
  why: 'Le mobile ne dessinait que quatre rangées d’interrupteurs inertes : il affiche maintenant les seize catégories à trois canaux (appli, push, e-mail), branchées comme sur ordinateur.',
  provides: ['categories', 'notificationsOccupe'],
  apply(jsx) {
    if (jsx.includes('<CategoriesNotificationsMobile')) return { jsx, applied: false };
    const marque = jsx.indexOf('>Non désactivable</div>');
    if (marque === -1) return { jsx, applied: false };
    const debut = jsx.lastIndexOf(DEBUT_CARTE, marque);
    if (debut === -1) return { jsx, applied: false };
    const fin = finElement(jsx, debut);
    if (fin === -1) return { jsx, applied: false };
    const neuf = '<CategoriesNotificationsMobile categories={categories} occupe={notificationsOccupe} />';
    return { jsx: jsx.slice(0, debut) + neuf + jsx.slice(fin), applied: true };
  },
};

export const ADAPTATIONS_NOTIFICATIONS_MOBILE = [K07_MOBILE_CATEGORIES];

/** Le composant que cette adaptation pose, pour le registre d'imports. */
export const AJOUTS_NOTIFICATIONS_MOBILE = {
  CategoriesNotificationsMobile: '@/components/categories-notifications-mobile',
};
