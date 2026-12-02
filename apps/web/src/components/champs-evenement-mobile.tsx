import type { CSSProperties } from 'react';
import type { E03Data } from '@/screens/agenda/data';

/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ CRÉER UN ÉVÉNEMENT SUR MOBILE : LES CHAMPS QUE LA MAQUETTE MOBILE N'AVAIT PAS  ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Relevé aux deux largeurs sur `/agenda/nouveau` : 10 champs sur ordinateur, 5 sur mobile. La maquette mobile dessine le
 * type, le Titre, le Lieu, l'Adresse, le Début et la Capacité. Il manquait la Description, la Ville, la Fin, « Réservé à
 * un réseau » et la couverture.
 *
 * ⚠ LA VILLE MANQUAIT, ET C'EST LE PLUS GRAVE : un événement appartient à une ville. Sans ce champ, un membre sur téléphone
 * ne pouvait pas dire où a lieu son événement, et dépendait de ce que le formulaire déduisait.
 *
 * Ces champs sont ceux du cadre d'ordinateur, lus de la MÊME donnée (`formulaire`) et branchés sur les MÊMES gestes. Deux
 * emplacements : `haut` (Description, Ville) juste sous le Titre ; `bas` (Fin, Réseau, Couverture) sous le Début et la
 * Capacité. Mêmes styles que les champs voisins du cadre mobile.
 */

type Formulaire = E03Data['formulaire'];

const LIBELLE: CSSProperties = { fontSize: '12.5px', fontWeight: 700, marginBottom: '6px' };

const CHAMP: CSSProperties = {
  minHeight: '48px',
  borderRadius: '14px',
  border: '1px solid #E6EBE9',
  background: '#fff',
  padding: '13px 14px',
  fontSize: '14px',
  lineHeight: 1.5,
  width: '100%',
  boxSizing: 'border-box',
  font: 'inherit',
  color: '#16211D',
  outline: 'none',
};

function Haut({ formulaire }: { readonly formulaire: Formulaire }) {
  return (
    <>
      <div style={{ flexShrink: 0 }}>
        <div style={LIBELLE}>Description</div>
        <textarea
          value={formulaire.description}
          onChange={formulaire.onDescription}
          aria-label="La description de l’événement"
          maxLength={3000}
          data-evenement-description=""
          style={{ ...CHAMP, minHeight: '96px', resize: 'vertical' }}
        />
      </div>
      <div style={{ flexShrink: 0 }}>
        <div style={LIBELLE}>Ville</div>
        <select
          value={formulaire.villeId}
          onChange={formulaire.onVille}
          aria-label="La ville de l’événement"
          data-evenement-ville=""
          style={CHAMP}
        >
          <option value="">Choisir une ville</option>
          {formulaire.villes.map((v) => (
            <option key={v.id} value={v.id}>
              {v.nom}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}

function Bas({ formulaire }: { readonly formulaire: Formulaire }) {
  return (
    <>
      <div style={{ flexShrink: 0 }}>
        <div style={LIBELLE}>Fin</div>
        <input
          type="datetime-local"
          value={formulaire.fin}
          onChange={formulaire.onFin}
          aria-label="La fin"
          data-evenement-fin=""
          style={CHAMP}
        />
      </div>
      <div style={{ flexShrink: 0 }}>
        <div style={LIBELLE}>Réservé à un réseau</div>
        <select
          value={formulaire.reseauId}
          onChange={formulaire.onReseau}
          disabled={formulaire.reseauFige}
          aria-label="Réservé à un réseau"
          data-evenement-reseau=""
          style={CHAMP}
        >
          <option value="">Ouvert à tous</option>
          {formulaire.reseaux.map((r) => (
            <option key={r.id} value={r.id}>
              {r.nom}
            </option>
          ))}
        </select>
      </div>
      <label
        data-evenement-couverture=""
        style={{
          ...CHAMP,
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          cursor: 'pointer',
          color: '#16785E',
          fontWeight: 700,
          flexShrink: 0,
        }}
      >
        {formulaire.couverture === '' ? 'Ajouter une couverture' : formulaire.couverture}
        <input
          type="file"
          accept="image/*"
          onChange={formulaire.onCouverture}
          style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }}
        />
      </label>
    </>
  );
}

export function ChampsEvenementMobile({
  partie,
  formulaire,
}: {
  readonly partie: 'haut' | 'bas';
  readonly formulaire: Formulaire;
}) {
  return partie === 'haut' ? <Haut formulaire={formulaire} /> : <Bas formulaire={formulaire} />;
}
