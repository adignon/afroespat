/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ DES CARTES QUI CHARGENT — LE CHARGEMENT D'UN COMPOSANT DE DONNÉES          ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur : « On peut avoir des card loader. C'est plus esthétique. Sur toutes les pages et même sur mobile […]
 * Pour les différents composants de données. »
 *
 * `VoileChargement` couvre la PAGE pendant son arrivée. Ce composant-ci est celui d'une SECTION : liste, panneau, fiche
 * qui attend ses données alors que le reste de la page est déjà là. Il remplace les phrases « Chargement du fil… » qui
 * s'affichaient à la place du contenu, et se règle sur la forme de ce qu'il annonce :
 *
 *   · `carte`   publication, demande, annonce : avatar, deux lignes, texte, visuel optionnel, actions ;
 *   · `ligne`   membre, conversation, notification : avatar et deux lignes ;
 *   · `fiche`   bandeau + titre + paragraphes (détail d'un réseau, d'une ville, d'un événement).
 *
 * Il reprend les classes de `globals.css` (`.voile-bloc`, `.voile-carte`…) : un seul reflet, une seule couleur de
 * squelette, et `prefers-reduced-motion` l'arrête partout. Les dimensions sont celles de `width: 100%` : il tient dans
 * une colonne étroite (mobile, panneau latéral) comme dans une grande.
 *
 * Le libellé reste dans le DOM, lisible par les lecteurs d'écran (`role="status"`), pour qu'un mot de chargement
 * subsiste pour la technologie d'assistance et pour les épreuves qui le cherchent.
 */

export type FormeCartes = 'carte' | 'ligne' | 'fiche';

export function CartesChargement({
  libelle = 'Chargement…',
  forme = 'carte',
  nombre,
  compact = false,
}: {
  /** Ce que lit un lecteur d'écran : « Chargement du fil… ». */
  readonly libelle?: string;
  readonly forme?: FormeCartes;
  /** Combien de cartes ; par défaut 2 cartes, 3 lignes ou 1 fiche. */
  readonly nombre?: number;
  /** Dans un panneau étroit : moins d'air autour des cartes. */
  readonly compact?: boolean;
}) {
  const combien = nombre ?? (forme === 'carte' ? 2 : forme === 'ligne' ? 3 : 1);
  return (
    <div
      role="status"
      aria-live="polite"
      data-cartes-chargement={forme}
      style={{ display: 'flex', flexDirection: 'column', gap: compact ? 8 : 12, width: '100%' }}
    >
      <span className="voile-sr-seul">{libelle}</span>
      {Array.from({ length: combien }, (_, i) => (
        <div key={i} aria-hidden="true">
          {forme === 'carte' ? <CarteDonnee avecVisuel={i === 0} compact={compact} /> : null}
          {forme === 'ligne' ? <LigneDonnee /> : null}
          {forme === 'fiche' ? <FicheDonnee /> : null}
        </div>
      ))}
    </div>
  );
}

function CarteDonnee({ avecVisuel, compact }: { readonly avecVisuel: boolean; readonly compact: boolean }) {
  return (
    <div className="voile-carte" style={compact ? { padding: 12, borderRadius: 16 } : undefined}>
      <div className="voile-entete-carte">
        <div className="voile-bloc voile-avatar" />
        <div className="voile-lignes">
          <div className="voile-bloc voile-texte voile-texte-moyen" />
          <div className="voile-bloc voile-texte voile-texte-court" />
        </div>
      </div>
      <div className="voile-bloc voile-texte" />
      <div className="voile-bloc voile-texte voile-texte-long" />
      {avecVisuel ? <div className="voile-bloc voile-visuel" /> : null}
      <div className="voile-actions-carte">
        <div className="voile-bloc voile-action" />
        <div className="voile-bloc voile-action" />
      </div>
    </div>
  );
}

function LigneDonnee() {
  return (
    <div className="voile-carte" style={{ padding: 12, borderRadius: 16 }}>
      <div className="voile-entete-carte">
        <div className="voile-bloc voile-avatar voile-avatar-petit" />
        <div className="voile-lignes">
          <div className="voile-bloc voile-texte voile-texte-long" />
          <div className="voile-bloc voile-texte voile-texte-court" />
        </div>
      </div>
    </div>
  );
}

function FicheDonnee() {
  return (
    <div className="voile-carte" style={{ padding: 0, overflow: 'hidden' }}>
      <div className="voile-bloc" style={{ height: 120, borderRadius: 0 }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16 }}>
        <div className="voile-bloc voile-titre" />
        <div className="voile-bloc voile-texte" />
        <div className="voile-bloc voile-texte voile-texte-long" />
        <div className="voile-bloc voile-texte voile-texte-moyen" />
      </div>
    </div>
  );
}
