/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ RÉSEAU — LA COLONNE DE DROITE N'A PLUS « RÔLES » NI « À PROPOS »           ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur : « Sur web la section "Rôle" et "À propos" ne sont pas nécessaires.
 * D'ailleurs tu peux les supprimer sur toutes les autres sections aussi dans un
 * groupe. »
 *
 * Les planches d'ordinateur de chaque onglet d'un réseau dessinent, à droite du
 * contenu, une colonne de cartes : « RÔLES » (onglet Membres), « À PROPOS » (tous les
 * onglets), et d'autres cartes utiles (« PROCHAIN ÉVÉNEMENT »…). On retire les deux
 * premières ; les autres restent. Quand la colonne se vide (onglet « À propos » lui-même,
 * dont le contenu dit déjà tout), elle est retirée, et l'onglet Membres, qui était
 * rangé de droite à gauche pour laisser sa colonne à gauche, reprend toute la largeur.
 *
 * Chaque carte est reconnue à SON LIBELLÉ, premier enfant de la carte, et retirée
 * ENTIÈRE (en comptant les balises). Sans ce motif, l'adaptation ne fait rien.
 */
import { finElement } from './reseau-vivant.mjs';

const CARTE =
  '<div style={{ background: "#fff", border: "1px solid #E6EBE9", borderRadius: "22px", padding: "18px" }}>';

/** Retire la carte dont le libellé est `libelle`, si elle est dans une colonne (`<aside>`). */
function retirerCarte(jsx, libelle) {
  const marque = `>${libelle}</div>`;
  const i = jsx.indexOf(marque);
  if (i < 0) return jsx;
  const debut = jsx.lastIndexOf(CARTE, i);
  if (debut < 0) return jsx;
  // Le libellé doit être le PREMIER enfant de la carte : rien d'autre entre les deux.
  const entre = jsx.slice(debut + CARTE.length, i);
  if (entre.includes('</div>') || !entre.startsWith('<div style=')) return jsx;
  // Et la carte doit vivre dans une colonne latérale, pas ailleurs dans la page.
  if (jsx.lastIndexOf('<aside', debut) < 0) return jsx;
  const fin = finElement(jsx, debut);
  if (fin === -1) return jsx;
  return jsx.slice(0, debut) + jsx.slice(fin);
}

const ASIDE_VIDE = /<aside [^>]*><\/aside>/;

/** L'onglet Membres range sa colonne à gauche (`row-reverse`) : sans elle, pleine largeur. */
const MEMBRES_RANGEE =
  'flexDirection: "row-reverse", flexWrap: "wrap", gap: "24px", alignItems: "flex-start" }}><div style={{ flex: "1 1 420px", maxWidth: "560px"';
const MEMBRES_PLEINE =
  'flexDirection: "row", flexWrap: "wrap", gap: "24px", alignItems: "flex-start" }}><div style={{ flex: "1 1 420px", maxWidth: "none"';

export const RETRAIT_ROLES_A_PROPOS = {
  screens: ['A08T'],
  nom: 'RETRAIT_ROLES_A_PROPOS',
  why: 'Les cartes « Rôles » et « À propos » de la colonne de droite d’un réseau ne servent pas : elles sont retirées de tous les onglets.',
  provides: [],
  apply(jsx) {
    let out = retirerCarte(jsx, 'RÔLES');
    // « À PROPOS » : une seule occurrence par planche, mais on boucle par prudence.
    for (let garde = 0; garde < 3; garde += 1) {
      const suivant = retirerCarte(out, 'À PROPOS');
      if (suivant === out) break;
      out = suivant;
    }
    if (out === jsx) return { jsx, applied: false };
    if (ASIDE_VIDE.test(out)) {
      out = out.replace(ASIDE_VIDE, '');
      out = out.replace(MEMBRES_RANGEE, MEMBRES_PLEINE);
    }
    return { jsx: out, applied: true };
  },
};

export const ADAPTATIONS_RESEAU_COLONNE = [RETRAIT_ROLES_A_PROPOS];
