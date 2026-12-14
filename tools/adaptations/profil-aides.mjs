/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ K01 · LES TYPES D'AIDE DU PROFIL, SOUS L'INTERRUPTEUR « DISPONIBLE POUR AIDER » ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur : « Au niveau du profil, switch "Disponible pour aider" : les options d'aide sélectionnées ne s'affichent
 * pas, ni celles disponibles aussi. Or l'utilisateur peut modifier. »
 *
 * Les deux cadres (ordinateur et téléphone) dessinent la même rangée « Disponible pour aider » ; `ChoixAidesProfil`
 * se pose juste après elle, aux deux largeurs, et ne s'affiche que quand l'interrupteur est allumé.
 */
import { finElement } from './reseau-vivant.mjs';

const RANGEE = '<div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 0" }}>';

export const K01_AIDES = {
  screens: ['K01'],
  nom: 'K01_CHOIX_AIDES',
  why: 'Les types d’aide du profil (`helpTypes`) n’avaient ni liste des choix ni état : ils se choisissent maintenant sous l’interrupteur « Disponible pour aider », aux deux largeurs.',
  provides: [],
  apply(jsx) {
    if (jsx.includes('<ChoixAidesProfil')) return { jsx, applied: false };
    const titre = jsx.indexOf('>Disponible pour aider</div>');
    if (titre === -1) return { jsx, applied: false };
    const debut = jsx.lastIndexOf(RANGEE, titre);
    if (debut === -1) return { jsx, applied: false };
    const fin = finElement(jsx, debut);
    if (fin === -1) return { jsx, applied: false };
    return {
      jsx: `${jsx.slice(0, fin)}<ChoixAidesProfil edition={edition} />${jsx.slice(fin)}`,
      applied: true,
    };
  },
};

export const ADAPTATIONS_PROFIL_AIDES = [K01_AIDES];

/** Les composants que cette adaptation pose, pour le registre d'imports. */
export const AJOUTS_PROFIL_AIDES = {
  ChoixAidesProfil: '@/components/choix-aides-profil',
};
