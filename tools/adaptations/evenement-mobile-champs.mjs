/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ E03 MOBILE · LES CHAMPS DE L'ÉVÉNEMENT QUE LE CADRE MOBILE N'AVAIT PAS        ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Relevé aux deux largeurs sur `/agenda/nouveau` : 10 champs sur ordinateur, 5 sur mobile. Manquaient la Description, la
 * Ville (un événement appartient à une ville), la Fin, « Réservé à un réseau » et la couverture.
 *
 * Deux emplacements, ancrés sur la structure du cadre et COMPTANT les balises (`finElement`) :
 *   · `haut` (Description, Ville) juste après le champ Titre ;
 *   · `bas` (Fin, Réseau, Couverture) juste après la rangée Début / Capacité.
 *
 * Sur le cadre d'ordinateur, qui dessine déjà ces champs, l'adaptation ne trouve pas son motif et ne fait rien.
 */
import { finElement } from './reseau-vivant.mjs';

const BLOC = '<div style={{ flexShrink: "0" }}>';

export const E03_MOBILE_CHAMPS = {
  screens: ['E03'],
  nom: 'E03_MOBILE_CHAMPS',
  why: 'Le formulaire mobile d’événement n’avait ni Description, Ville, Fin, réseau ni couverture : ils sont ajoutés, lus de la même donnée que sur ordinateur.',
  provides: [],
  apply(jsx) {
    if (jsx.includes('<ChampsEvenementMobile')) return { jsx, applied: false };
    // Le cadre d'ordinateur dessine déjà la description : rien à ajouter.
    if (jsx.includes('data-evenement-description')) return { jsx, applied: false };
    let out = jsx;

    // 1. Après le champ Titre.
    const titre = out.indexOf('>Titre</div>');
    if (titre === -1) return { jsx, applied: false };
    const blocTitre = out.lastIndexOf(BLOC, titre);
    if (blocTitre === -1) return { jsx, applied: false };
    const finTitre = finElement(out, blocTitre);
    if (finTitre === -1) return { jsx, applied: false };
    out = `${out.slice(0, finTitre)}<ChampsEvenementMobile partie="haut" formulaire={formulaire} />${out.slice(finTitre)}`;

    // 2. Après la rangée Début / Capacité : le bloc Capacité, puis la fermeture de la rangée.
    const capacite = out.indexOf('>Capacité</div>');
    if (capacite === -1) return { jsx, applied: false };
    const blocCapacite = out.lastIndexOf(BLOC, capacite);
    if (blocCapacite === -1) return { jsx, applied: false };
    const finCapacite = finElement(out, blocCapacite);
    if (finCapacite === -1 || !out.startsWith('</div>', finCapacite)) return { jsx, applied: false };
    const pos = finCapacite + '</div>'.length;
    out = `${out.slice(0, pos)}<ChampsEvenementMobile partie="bas" formulaire={formulaire} />${out.slice(pos)}`;

    return { jsx: out, applied: true };
  },
};

export const ADAPTATIONS_EVENEMENT_MOBILE = [E03_MOBILE_CHAMPS];

/** Le composant que cette adaptation pose, pour le registre d'imports. */
export const AJOUTS_EVENEMENT_MOBILE = {
  ChampsEvenementMobile: '@/components/champs-evenement-mobile',
};
