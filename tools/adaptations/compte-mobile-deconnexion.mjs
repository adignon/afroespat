/**
 * COMPTE · EN-TÊTE MOBILE : LE SOLEIL DEVIENT « SE DÉCONNECTER ».
 *
 * Le porteur : « Sur mobile remplace l'icon de light dans le header par déconnexion aussi » (après l'avoir demandé pour
 * le rail du bureau). La maquette de la page « Compte » (K01) dessine, à droite du titre, une pastille ronde de 40 px
 * portant un engrenage à rayons — un `<span>` sans aucun geste. Elle est remplacée par le bouton de déconnexion, de même
 * taille (variante `rond` de `BoutonDeconnexionRail`).
 *
 * Ancrée sur la structure : sans pastille à ce motif (cadre d'ordinateur), elle ne fait rien.
 */

const PASTILLE_ENGRENAGE =
  /<span style=\{\{ width: "40px", height: "40px", borderRadius: "999px", background: "(#[0-9A-Fa-f]+)"[^}]*\}\}><svg[^>]*><path d="M12 15a3 3 0 1 0 0-6[^"]*" \/><\/svg><\/span>/;

export const COMPTE_MOBILE_DECONNEXION = {
  screens: ['K01'],
  nom: 'COMPTE_MOBILE_DECONNEXION',
  why: 'Dans l’en-tête mobile de « Compte », l’icône de réglage (soleil) devient le bouton « Se déconnecter ».',
  provides: [],
  apply(jsx) {
    const m = PASTILLE_ENGRENAGE.exec(jsx);
    if (m === null) return { jsx, applied: false };
    const remplacement = `<BoutonDeconnexionRail rond couleur="#16211D" fond="${m[1]}" />`;
    return {
      jsx: jsx.slice(0, m.index) + remplacement + jsx.slice(m.index + m[0].length),
      applied: true,
    };
  },
};

export const ADAPTATIONS_COMPTE_MOBILE_DECONNEXION = [COMPTE_MOBILE_DECONNEXION];
