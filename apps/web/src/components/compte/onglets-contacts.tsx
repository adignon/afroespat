import type { OngletContacts } from '@/screens/compte/data';

/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ LES ONGLETS DE « CONTACTS » — DE VRAIS ONGLETS                             ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur : « les tabs (demandes, suggestions, bloquée) marchent-ils ? Sur mobile bloqué ne s'affiche pas. Aussi
 * normalement il y a des tabs mais toutes les sections s'affichent en même temps au lieu de s'afficher quand leur tab
 * est actif. »
 *
 * MESURÉ : sur ordinateur les quatre pastilles étaient des `<span>` sans geste, sur téléphone trois ancres vers des
 * cartes toutes affichées, et « Bloqués » n'existait pas à 390 px. Ici, un bouton par panneau (`role="tab"`), et
 * l'écran ne montre que le panneau choisi.
 *
 * Le DESSIN est celui de la rangée de la maquette, valeur pour valeur (fond `#EEF2F0`, rayon 14, pastille active
 * `#fff`, inactive `#5D6B66`). Seul ajout : `overflowX: auto` et `maxWidth: 100%`, parce que quatre onglets ne tiennent
 * pas toujours dans 358 px — la rangée défile au lieu de déborder de la page.
 */
export function OngletsContacts({
  actif,
  onChoisir,
  libelleContacts,
  demandes,
}: {
  readonly actif: OngletContacts | undefined;
  readonly onChoisir: ((onglet: OngletContacts) => void) | undefined;
  readonly libelleContacts: string;
  readonly demandes: number;
}) {
  const courant: OngletContacts = actif ?? 'contacts';
  const onglets: readonly { readonly cle: OngletContacts; readonly libelle: string }[] = [
    { cle: 'contacts', libelle: libelleContacts },
    { cle: 'demandes', libelle: `Demandes · ${String(demandes)}` },
    { cle: 'suggestions', libelle: 'Suggestions' },
    { cle: 'bloques', libelle: 'Bloqués' },
  ];
  return (
    <div
      role="tablist"
      aria-label="Contacts"
      data-contacts-onglets=""
      style={{
        display: 'flex',
        gap: '4px',
        background: '#EEF2F0',
        borderRadius: '14px',
        padding: '4px',
        flexShrink: 0,
        alignSelf: 'flex-start',
        maxWidth: '100%',
        overflowX: 'auto',
      }}
    >
      {onglets.map((o) => (
        <button
          key={o.cle}
          type="button"
          role="tab"
          aria-selected={courant === o.cle}
          data-contacts-onglet={o.cle}
          onClick={() => {
            onChoisir?.(o.cle);
          }}
          style={{
            padding: '9px 16px',
            borderRadius: '11px',
            border: 'none',
            font: 'inherit',
            fontSize: '13px',
            fontWeight: 700,
            whiteSpace: 'nowrap',
            cursor: 'pointer',
            background: courant === o.cle ? '#fff' : 'transparent',
            color: courant === o.cle ? '#16211D' : '#5D6B66',
          }}
        >
          {o.libelle}
        </button>
      ))}
    </div>
  );
}
