import { CartesChargement, type FormeCartes } from './cartes-chargement';

/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ L'ÉTAT VIDE D'UNE SECTION — DANS LA CARTE, À LA PLACE DE LA LISTE          ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur : « Si vide il faut aussi afficher un message pour toutes les
 * sections. »
 *
 * ── POURQUOI DANS LE CADRE, ET NON PLUS EN BANDE SOUS LA PAGE ─────────────
 *
 * `reseau-screen.tsx` posait déjà des bandes `role="status"` « Aucune
 * publication dans ce réseau », « Aucun membre à afficher »… — HORS du cadre,
 * en frère du fragment. MESURÉ au navigateur, fenêtre de 1 440 px : la bande du
 * fil vide tombait à y = 1 009, sous le rail et la colonne de droite, c'est-à-dire
 * en bas de la fenêtre et loin de la carte vide qu'elle commentait. Le lecteur
 * voyait une carte blanche muette.
 *
 * La phrase est donc posée là où la liste aurait été, par les adaptations des
 * cadres. Ses mesures sont celles des bandes qu'elle remplace — le gris
 * `#5D6B66` et les 13 px —, et rien d'autre n'est dessiné : ni icône, ni cadre,
 * puisque la maquette ne dessine aucun état vide pour ces listes.
 */
/**
 * Une phrase « Chargement de… » n'est PAS un état vide : c'est une section qui attend ses données. Elle s'affiche
 * en cartes de chargement (voir `cartes-chargement.tsx`), dans la forme de ce qu'elle annonce, et la phrase reste
 * lisible pour les lecteurs d'écran. Tous les écrans qui disaient « Chargement du fil… » en profitent sans changer.
 */
function formeDeChargement(texte: string, compact: boolean): FormeCartes {
  const t = texte.toLowerCase();
  if (/membre|contact|profil|conversation|notification|r[eé]seaux|parcours|stories|propositions|commentaires|[eé]mojis/.test(t)) return 'ligne';
  if (/fiche|ville|agenda|[eé]v[eé]nement|guide|compte/.test(t)) return 'fiche';
  return compact ? 'ligne' : 'carte';
}

export function EtatVide({
  texte,
  compact = false,
}: {
  readonly texte: string;
  readonly compact?: boolean;
}) {
  if (/^chargement/i.test(texte.trim())) {
    return <CartesChargement libelle={texte} forme={formeDeChargement(texte, compact)} compact={compact} />;
  }
  return (
    <p
      role="status"
      data-etat-vide=""
      style={{
        margin: compact ? '10px 0 0' : '0',
        padding: compact ? '0' : '18px 12px',
        color: '#5D6B66',
        fontSize: compact ? '12.5px' : '13px',
        lineHeight: 1.5,
        textAlign: compact ? 'left' : 'center',
      }}
    >
      {texte}
    </p>
  );
}
