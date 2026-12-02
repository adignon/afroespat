/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ K02 · SUR SON PROPRE PROFIL, AUCUN GESTE ADRESSÉ À SOI-MÊME                ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur : « sur son profil on ne devrait pas pouvoir se recommander soi-même […] on ne devrait pas s'écrire à soi-même
 * […] les boutons trois points ne sont pas cliquables sur son propre profil : retire tout ça si c'est intentionnel. »
 *
 * Quand le profil visité est le sien (`contact.etat === "soi"`), la rangée d'actions de la maquette n'a plus de sens :
 *
 *   · « Écrire » : le serveur refuse déjà une conversation avec soi (`SELF_CONVERSATION`) ;
 *   · « Votre profil » : un bouton désactivé qui n'annonçait que lui-même ;
 *   · « Recommander » : le serveur refuse déjà une auto-recommandation (`SELF_RECOMMENDATION`) ;
 *   · « ··· » : son menu (retirer, signaler, bloquer) est vide sur soi, le rond restait là, inerte.
 *
 * Le serveur gardait donc la règle, mais l'écran affichait des boutons qui ne pouvaient que échouer ou ne rien faire. Sur
 * soi, la rangée disparaît (ordinateur), la barre d'actions du bas aussi (mobile), et le rond « ··· » du bandeau mobile.
 *
 * Chaque coupe est ancrée sur la structure (le bouton « Écrire », le composant `MenuRond`) et COMPTE ses balises
 * (`finElement`). L'adaptation n'est « appliquée » que si elle a trouvé son motif.
 */
import { finElement } from './reseau-vivant.mjs';
import { ouvranteAvant } from './outils-lot-e.mjs';

const SOI = 'contact.etat === "soi"';

/** Enveloppe l'élément qui commence à `debut` dans `{soi ? null : ( … )}`. `null` si les balises ne se referment pas. */
function envelopper(jsx, debut) {
  const fin = finElement(jsx, debut);
  if (fin === -1) return null;
  return `${jsx.slice(0, debut)}{${SOI} ? null : (${jsx.slice(debut, fin)})}${jsx.slice(fin)}`;
}

export const K02_SOI_SANS_GESTES = {
  screens: ['K02'],
  nom: 'K02_SOI_SANS_GESTES',
  why: "Sur son propre profil, « Écrire », « Votre profil », « Recommander » et le rond « ··· » n'ont aucun sens (le serveur refuse déjà de s'écrire ou de se recommander) : ils disparaissent.",
  provides: [],
  apply(jsx) {
    let out = jsx;
    let applique = false;

    // 1. La rangée (ordinateur) ou la barre d'actions (mobile) qui porte « Écrire ».
    const ecrire = out.indexOf('<button type="button" onClick={onEcrire}');
    if (ecrire !== -1) {
      const rangee = ouvranteAvant(out, ecrire, 'div');
      if (rangee !== -1) {
        const neuf = envelopper(out, rangee);
        if (neuf !== null) {
          out = neuf;
          applique = true;
        }
      }
    }

    // 2. Le rond « ··· » du bandeau mobile (le menu est vide sur soi : le rond ne ferait rien).
    const menu = out.indexOf('<MenuRond entrees={optionsMobile');
    if (menu !== -1) {
      const neuf = envelopper(out, menu);
      if (neuf !== null) {
        out = neuf;
        applique = true;
      }
    }

    return applique ? { jsx: out, applied: true } : { jsx, applied: false };
  },
};
