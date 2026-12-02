/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ E01 · LE PANNEAU DE GAUCHE A LA HAUTEUR DE L'ÉCRAN, LE CALENDRIER DÉFILE DEDANS ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur : « La side bar de la page des événements ne devrait pas être longue comme ça mais avoir la hauteur de
 * l'écran sur ordinateur ; le header montrant le mois est fixe et la partie calendrier scrolle dedans, dans son cadre,
 * avec le titre Calendrier qui est fixe aussi. »
 *
 * La maquette dessine le panneau à sa hauteur naturelle (tous les jours du mois en liste : plus de mille pixels). Il
 * prend maintenant exactement la hauteur de la fenêtre :
 *
 *   · le bandeau du mois (flèches, « Aujourd'hui · N événements ») reste en haut, fixe ;
 *   · la carte « CALENDRIER » remplit la hauteur restante : son titre est fixe, SEULE la liste des semaines défile ;
 *   · la légende (« Près de moi », « J'y vais ») et « Créer un événement » restent visibles sous la liste ;
 *   · le rail vert de gauche s'étire sur la même hauteur.
 *
 * Chaque coupe est ancrée sur la structure (un attribut, un texte, la suite immédiate d'une balise). L'adaptation ne
 * s'applique que si TOUS les motifs sont là (et APRÈS `ADAPTATIONS_ZONES`, qui pose `data-zone` et la hauteur maximale) : un cadre à moitié modifié serait pire qu'un cadre intact. Sur le cadre
 * mobile, qui ne dessine pas ce panneau, elle ne trouve rien et ne fait rien.
 */

const ETAPES = [
  // 1. la zone de gauche : hauteur de la fenêtre, rien ne déborde
  {
    motif: /(data-zone="gauche" style=\{\{[^}]*?)maxHeight: "100vh", overflowY: "auto"/,
    vers: '$1height: "100vh", overflow: "hidden"',
  },
  // 2. la rangée rail + colonne remplit la hauteur restante
  {
    motif: /<div style=\{\{ display: "flex", gap: "12px", paddingTop: "12px" \}\}>(\s*<RailSurvol)/,
    vers: '<div style={{ display: "flex", gap: "12px", paddingTop: "12px", paddingBottom: "12px", flex: "1", minHeight: "0" }}>$1',
  },
  // 3. la colonne du calendrier peut rétrécir
  {
    motif:
      /<div style=\{\{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "12px" \}\}>(\s*<div style=\{\{ background: "#0F5C48")/,
    vers: '<div style={{ flex: "1", minWidth: "0", minHeight: "0", display: "flex", flexDirection: "column", gap: "12px" }}>$1',
  },
  // 4. le bandeau du mois ne rétrécit jamais
  {
    motif: /<div style=\{\{ background: "#0F5C48", borderRadius: "22px", padding: "16px", color: "#fff" \}\}>/,
    vers: '<div style={{ background: "#0F5C48", borderRadius: "22px", padding: "16px", color: "#fff", flexShrink: "0" }}>',
  },
  // 5. la carte calendrier remplit le reste de la hauteur
  {
    motif:
      /<div style=\{\{ background: "#fff", border: "1px solid #E6EBE9", borderRadius: "22px", padding: "12px" \}\}>(\s*<div style=\{\{ padding: "0 6px 6px" \}\}>)/,
    vers: '<div style={{ background: "#fff", border: "1px solid #E6EBE9", borderRadius: "22px", padding: "12px", flex: "1", minHeight: "0", display: "flex", flexDirection: "column" }}>$1',
  },
  // 5 bis. … et son titre « CALENDRIER » est fixe
  {
    motif: /<div style=\{\{ padding: "0 6px 6px" \}\}>(\s*<div style=\{\{ fontSize: "10\.5px", fontWeight: "700", letterSpacing: "1px", color: "#8A958F" \}\}>CALENDRIER)/,
    vers: '<div style={{ padding: "0 6px 6px", flexShrink: "0" }}>$1',
  },
  // 6. les semaines défilent dans un conteneur à elles
  {
    motif: /(\{\(panneau\.semaines \?\? \[\]\)\.map\()/,
    vers: '<div data-agenda-semaines="" style={{ flex: "1", minHeight: "0", overflowY: "auto" }}>$1',
  },
  // 7. … refermé juste avant la légende, qui reste fixe
  {
    motif: /(\)\)\}\s*)(<div style=\{\{ display: "flex", gap: "14px", padding: "10px 10px 2px", )/,
    vers: '$1</div>$2flexShrink: "0", ',
  },
  // 8. « Créer un événement » reste visible
  {
    motif: /<div style=\{\{ display: "flex", flexDirection: "column", gap: "6px" \}\}>(\s*<Link href="\/agenda\/nouveau")/,
    vers: '<div style={{ display: "flex", flexDirection: "column", gap: "6px", flexShrink: "0" }}>$1',
  },
];

export const AG_E01_PANNEAU_HAUTEUR = {
  screens: ['E01'],
  nom: 'AG_E01_PANNEAU_HAUTEUR',
  why: "Le panneau de gauche de l'agenda tenait toute la longueur du mois : il prend la hauteur de la fenêtre, avec le mois et le titre fixes et les semaines qui défilent dans leur cadre.",
  provides: [],
  apply(jsx) {
    let out = jsx;
    for (const { motif, vers } of ETAPES) {
      if (!motif.test(out)) return { jsx, applied: false };
      out = out.replace(motif, vers);
    }
    return { jsx: out, applied: true };
  },
};
