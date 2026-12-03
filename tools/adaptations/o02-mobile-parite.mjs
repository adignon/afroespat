/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ O02 MOBILE · « D'OÙ VENEZ-VOUS, OÙ VIVEZ-VOUS ? » À PARITÉ AVEC L'ORDINATEUR   ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Des testeurs (« Togo » puis « Rennes ») ont trouvé l'écran incomplet ou mal renseigné sur téléphone. Relevé aux deux
 * largeurs : le cadre mobile n'a ni drapeau devant le pays, ni flèche sur le champ d'origine (qui ressemble à un texte
 * simple, blanc, alors que celui de la ville est un menu gris), ni phrase d'explication, ni bouton retour, ni
 * « Passer cette étape ».
 *
 * Cinq ajouts, lus des MÊMES données que le cadre d'ordinateur (`originFlag`, `onBack`) :
 *   · le bouton retour dans la barre de progression ;
 *   · la phrase sous le titre ;
 *   · le champ d'origine au même dessin que celui de la ville (fond gris, drapeau, flèche) ;
 *   · « Passer cette étape » sous « Continuer ».
 *
 * Ancrée sur la structure ; sans motif trouvé (cadre d'ordinateur, qui les dessine déjà), elle ne fait rien.
 */

const RETOUR =
  '<button type="button" onClick={onBack} aria-label="Retour" style={{ border: "none", padding: "0", font: "inherit", color: "inherit", cursor: "pointer", width: "36px", height: "36px", borderRadius: "999px", background: "#EEF2F0", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#16211D" strokeWidth="2" strokeLinecap="round"><path d="m15 18-6-6 6-6" /></svg></button>';

const PHRASE =
  '<p style={{ margin: "8px 0 0", fontSize: "14px", color: "#5D6B66", lineHeight: "1.55" }}>Ces informations vous rattachent au réseau de votre ville et de votre pays.</p>';

const FLECHE =
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#5D6B66" strokeWidth="2" strokeLinecap="round"><path d="m6 9 6 6 6-6" /></svg>';

const DRAPEAU =
  '<span aria-hidden="true" style={{ width: "22px", height: "15px", borderRadius: "3px", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", fontSize: "15px", lineHeight: 1 }}>{originFlag}</span>';

const PASSER =
  '<div style={{ textAlign: "center", marginTop: "14px" }}><a href="/bienvenue/objectif" style={{ fontSize: "13px", fontWeight: "700", color: "#5D6B66" }}>Passer cette étape</a></div>';

export const O02_MOBILE_PARITE = {
  screens: ['O02'],
  nom: 'O02_MOBILE_PARITE',
  why: 'Le cadre mobile du lieu n’avait ni retour, ni phrase, ni drapeau, ni flèche sur le pays, ni « Passer cette étape » : ils sont ajoutés, comme sur ordinateur.',
  provides: ['onBack', 'originFlag'],
  apply(jsx) {
    // Le cadre d'ordinateur dessine déjà le retour : rien à ajouter.
    if (jsx.includes('aria-label="Retour"') || jsx.includes('Passer cette étape')) return { jsx, applied: false };
    let out = jsx;

    // 1. Le bouton retour, avant la grille des six segments.
    const barre = '<div style={{ display: "flex", alignItems: "center", gap: "12px" }}><div style={{ flex: "1", display: "grid"';
    const iBarre = out.indexOf(barre);
    if (iBarre === -1) return { jsx, applied: false };
    const posGrille = iBarre + '<div style={{ display: "flex", alignItems: "center", gap: "12px" }}>'.length;
    out = `${out.slice(0, posGrille)}${RETOUR}${out.slice(posGrille)}`;

    // 2. La phrase, juste après le titre.
    const titre = "</h1>";
    const iTitre = out.indexOf(titre);
    if (iTitre === -1) return { jsx, applied: false };
    out = `${out.slice(0, iTitre + titre.length)}${PHRASE}${out.slice(iTitre + titre.length)}`;

    // 3. Le champ d'origine : fond gris comme celui de la ville, drapeau devant, flèche derrière.
    const champ = 'background: "#fff", border: "1px solid #E6EBE9", display: "flex", alignItems: "center", fontSize: "14.5px", fontWeight: "600" }}>{originName}<button type="button" onClick={onOriginOuvrir}';
    const iChamp = out.indexOf(champ);
    if (iChamp === -1) return { jsx, applied: false };
    const neuf =
      `background: "#F2F5F4", border: "1px solid #EAEEEC", display: "flex", alignItems: "center", gap: "10px", fontSize: "14.5px", fontWeight: "600" }}>${DRAPEAU}{originName}<span style={{ flex: "1" }}></span>${FLECHE}<button type="button" onClick={onOriginOuvrir}`;
    out = `${out.slice(0, iChamp)}${neuf}${out.slice(iChamp + champ.length)}`;

    // 4. « Passer cette étape », après le bouton « Continuer ».
    const continuer = '>Continuer</button>';
    const iCont = out.indexOf(continuer);
    if (iCont === -1) return { jsx, applied: false };
    const pos = iCont + continuer.length;
    out = `${out.slice(0, pos)}${PASSER}${out.slice(pos)}`;

    return { jsx: out, applied: true };
  },
};

export const ADAPTATIONS_O02_MOBILE = [O02_MOBILE_PARITE];
