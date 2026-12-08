/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ LOGEMENT EN PAUSE · LES DEUX LIGNES DU PANNEAU « SERVICES » QUI N'ONT PLUS DE PAGE ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * La location d'appartement est en pause depuis le 2026-12-02 : `/services/logement*` et `/services/alertes`
 * redirigent vers l'emploi, et les routes `/housing*` et `/me/alerts` (qui vit dans `housing.controller.ts`)
 * répondent `404`. Le panneau de gauche des écrans « Services » dessinait pourtant encore « Annonces logement »
 * (SERVICES) et « Mes alertes » (MON ESPACE) : deux entrées qui menaient à une redirection.
 *
 * `components/rail/menus.ts` avait déjà retiré « Annonces logement », mais il n'alimente pas ces cadres : leur
 * panneau est du JSX généré depuis la maquette. Cette adaptation retire donc les deux lignes du JSX généré, qu'elles
 * soient déjà des liens (`<a href=…>`) ou encore des `<div>`, selon l'ordre où les adaptations de liens sont passées.
 *
 * Quand le logement reviendra : supprimer ce module et son enregistrement dans `generate-screens.mjs`.
 */

const LIBELLES_RETIRES = ['Annonces logement', 'Mes alertes'];

/**
 * Retire la ligne du panneau dont le libellé est `libelle`.
 *
 * La ligne est `<a|div …><svg …>…</svg><span style={{ flex: "1" }}>LIBELLÉ</span>{compteur}</a|div>` : ses seuls
 * enfants sont l'icône et des `<span>`, donc la PREMIÈRE balise fermante du même nom après le libellé est la sienne.
 * On remonte à la balise ouvrante la plus proche AVANT l'icône.
 */
function retirerLigne(jsx, libelle) {
  const span = `<span style={{ flex: "1" }}>${libelle}</span>`;
  const iSpan = jsx.indexOf(span);
  if (iSpan === -1) return jsx;

  const iSvg = jsx.lastIndexOf('<svg', iSpan);
  if (iSvg === -1) return jsx;

  const iA = jsx.lastIndexOf('<a ', iSvg);
  const iDiv = jsx.lastIndexOf('<div ', iSvg);
  const debut = Math.max(iA, iDiv);
  if (debut === -1) return jsx;

  const balise = debut === iA ? 'a' : 'div';
  const fermante = `</${balise}>`;
  const iFin = jsx.indexOf(fermante, iSpan);
  if (iFin === -1) return jsx;

  return `${jsx.slice(0, debut)}${jsx.slice(iFin + fermante.length)}`;
}

export const LOGEMENT_EN_PAUSE_PANNEAU = {
  screens: ['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08', 'S09', 'S10'],
  nom: 'LOGEMENT_EN_PAUSE_PANNEAU',
  why: 'Le panneau « Services » ne propose plus « Annonces logement » ni « Mes alertes » : leurs pages redirigent vers l’emploi tant que le logement est en pause.',
  provides: [],
  apply(jsx) {
    let out = jsx;
    for (const libelle of LIBELLES_RETIRES) {
      // Une même ligne peut revenir dans un cadre : on retire toutes ses occurrences, d'une en une.
      for (
        let garde = 0;
        garde < 4 && out.includes(`<span style={{ flex: "1" }}>${libelle}</span>`);
        garde += 1
      ) {
        out = retirerLigne(out, libelle);
      }
    }
    return { jsx: out, applied: out !== jsx };
  },
};

/**
 * Le formulaire « Publier une demande » d'entraide disait encore « Pour un logement ou un emploi, utilisez Services. »
 * (phrase de la maquette, `05-entraide.mjs`). Le logement n'existe plus dans Services : il reste l'emploi.
 */
const PHRASE_ENTRAIDE = 'Pour un logement ou un emploi, utilisez Services.';

export const LOGEMENT_EN_PAUSE_TEXTES = {
  screens: ['*'],
  nom: 'LOGEMENT_EN_PAUSE_TEXTES',
  why: 'La phrase du formulaire d’entraide ne renvoie plus vers un service de logement qui n’existe plus.',
  provides: [],
  apply(jsx) {
    if (!jsx.includes(PHRASE_ENTRAIDE)) return { jsx, applied: false };
    return {
      jsx: jsx.split(PHRASE_ENTRAIDE).join('Pour un emploi, utilisez Services.'),
      applied: true,
    };
  },
};

export const ADAPTATIONS_LOGEMENT_EN_PAUSE = [LOGEMENT_EN_PAUSE_PANNEAU, LOGEMENT_EN_PAUSE_TEXTES];
