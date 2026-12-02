/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ K01 MOBILE · LES CHAMPS DU PROFIL QUE LE CADRE MOBILE N'AVAIT PAS             ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Relevé aux deux largeurs sur `/compte/profil` : le cadre mobile ne dessine que la Bio, la Ville, les Compétences, les
 * Langues et deux interrupteurs. Il manquait le Nom, le Pseudo, la Phase, la date d'Arrivée, le Pays d'origine, le Statut,
 * « Profil visible hors connexion » et « Changer ma photo ».
 *
 * Trois emplacements, tous ancrés sur la structure du cadre :
 *   1. avant la Bio : `ChampsIdentiteMobile` (Nom, Pseudo, Phase, Arrivée, Pays d'origine, Statut) ;
 *   2. après la rangée « Nouveaux arrivants » : `VisibiliteMobile` (profil visible hors connexion) ;
 *   3. sous le pseudo de l'en-tête : le bouton « Changer ma photo ».
 *
 * Les champs lisent `edition` et `profil` — les données du cadre d'ordinateur — et s'enregistrent par le même bouton.
 */
import { finElement } from './reseau-vivant.mjs';

const RANGEE = '<div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 0" }}>';
const BLOC = '<div style={{ flexShrink: "0" }}>';

const PHOTO =
  '<button type="button" onClick={edition.onPhoto} aria-label="Changer ma photo" data-k01-photo="" style={{ marginTop: "6px", padding: "0", background: "none", border: "none", font: "inherit", fontSize: "12.5px", fontWeight: "700", color: "#16785E", cursor: "pointer", textAlign: "left" }}>Changer ma photo</button>';

export const K01_MOBILE_CHAMPS = {
  screens: ['K01'],
  nom: 'K01_MOBILE_CHAMPS',
  why: 'Le profil mobile n’avait ni Nom, Pseudo, Phase, Arrivée, Pays d’origine, Statut, visibilité hors connexion ni changement de photo : ils sont ajoutés, lus des mêmes données que sur ordinateur.',
  provides: [],
  apply(jsx) {
    if (jsx.includes('<ChampsIdentiteMobile')) return { jsx, applied: false };
    let out = jsx;

    // 1. Avant la Bio.
    const bio = out.indexOf('>Bio</div>');
    if (bio === -1) return { jsx, applied: false };
    const blocBio = out.lastIndexOf(BLOC, bio);
    if (blocBio === -1) return { jsx, applied: false };
    out = `${out.slice(0, blocBio)}<ChampsIdentiteMobile edition={edition} profil={profil} />${out.slice(blocBio)}`;

    // 2. Après la rangée « Nouveaux arrivants ».
    const nouveaux = out.indexOf('>Nouveaux arrivants</div>');
    if (nouveaux === -1) return { jsx, applied: false };
    const rangee = out.lastIndexOf(RANGEE, nouveaux);
    if (rangee === -1) return { jsx, applied: false };
    const finRangee = finElement(out, rangee);
    if (finRangee === -1) return { jsx, applied: false };
    out = `${out.slice(0, finRangee)}<VisibiliteMobile edition={edition} />${out.slice(finRangee)}`;

    // 3. Sous le pseudo de l'en-tête.
    const pseudo = out.indexOf('{moi.pseudo}</div>');
    if (pseudo !== -1) {
      const pos = pseudo + '{moi.pseudo}</div>'.length;
      out = `${out.slice(0, pos)}${PHOTO}${out.slice(pos)}`;
    }

    return { jsx: out, applied: true };
  },
};

export const ADAPTATIONS_PROFIL_MOBILE = [K01_MOBILE_CHAMPS];

/** Les composants que cette adaptation pose, pour le registre d'imports. */
export const AJOUTS_PROFIL_MOBILE = {
  ChampsIdentiteMobile: '@/components/champs-profil-mobile',
  VisibiliteMobile: '@/components/champs-profil-mobile',
};
