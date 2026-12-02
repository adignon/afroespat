import { Fragment, type CSSProperties } from 'react';
import { PhrasePaysOrigine, PhrasePseudo } from '@/components/valeurs-vives';
import type { EditionProfil, K01Data } from '@/screens/compte/data';

/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ MON PROFIL SUR MOBILE : LES CHAMPS QUE LA MAQUETTE MOBILE N'AVAIT PAS DESSINÉS ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur, captures à l'appui : « La page du profil sur mobile a beaucoup moins d'options que sur le web. »
 *
 * Relevé aux deux largeurs sur `/compte/profil` : sur mobile, il manquait le Nom, le Pseudo, la Phase, la date d'Arrivée,
 * le Pays d'origine, le Statut (cinq choix), « Profil visible hors connexion » et « Changer ma photo ». La maquette
 * mobile ne dessine que la Bio, la Ville, les Compétences, les Langues et deux interrupteurs.
 *
 * Ces champs sont ceux du cadre d'ordinateur, lus des MÊMES données (`edition`, `profil`) et branchés sur les MÊMES gestes
 * (`onNom`, `onPseudo`, `onPhase`, `onArrivee`, `onChoisir`, `onVisible`) : un membre qui édite son profil sur téléphone
 * enregistre exactement ce qu'il enregistrerait sur ordinateur, par le même bouton « Enregistrer ». Les styles reprennent
 * ceux des champs voisins du cadre mobile (Bio, Ville) : même hauteur de 48 px, mêmes bords, mêmes libellés.
 */

const LIBELLE: CSSProperties = { fontSize: '12.5px', fontWeight: 700, marginBottom: '6px' };

const CHAMP: CSSProperties = {
  minHeight: '48px',
  width: '100%',
  borderRadius: '14px',
  border: '1px solid #E6EBE9',
  background: '#fff',
  padding: '13px 14px',
  fontSize: '14px',
  lineHeight: 1.5,
  font: 'inherit',
  color: '#16211D',
  outline: 'none',
  boxSizing: 'border-box',
};

const AIDE: CSSProperties = { fontSize: '11.5px', color: '#8A958F', marginTop: '6px', lineHeight: 1.45 };

/** Nom, Pseudo, Phase, Arrivée, Pays d'origine et Statut — posés avant la Bio. */
export function ChampsIdentiteMobile({
  edition,
  profil,
}: {
  readonly edition: EditionProfil;
  readonly profil: K01Data['profil'];
}) {
  return (
    <>
      <div style={{ flexShrink: 0 }}>
        <div style={LIBELLE}>Nom</div>
        <input
          type="text"
          value={edition.nom}
          onChange={edition.onNom}
          aria-label="Nom"
          autoComplete="name"
          data-k01-nom=""
          style={CHAMP}
        />
      </div>
      <div style={{ flexShrink: 0 }}>
        <div style={LIBELLE}>Pseudo</div>
        <input
          type="text"
          value={edition.pseudo}
          onChange={edition.onPseudo}
          aria-label="Pseudo"
          autoCapitalize="none"
          autoComplete="username"
          data-k01-pseudo=""
          style={CHAMP}
        />
        <div style={AIDE}>
          <PhrasePseudo />
        </div>
      </div>
      <div style={{ flexShrink: 0 }}>
        <div style={LIBELLE}>Phase</div>
        <select value={edition.phase} onChange={edition.onPhase} aria-label="Phase" data-k01-phase="" style={CHAMP}>
          {edition.phases.map((o) => (
            <option key={o.valeur} value={o.valeur}>
              {o.libelle}
            </option>
          ))}
        </select>
      </div>
      <div style={{ flexShrink: 0 }}>
        <div style={LIBELLE}>Arrivée</div>
        <input
          type="date"
          value={edition.arrivee}
          onChange={edition.onArrivee}
          aria-label="Date d’arrivée"
          data-k01-arrivee=""
          style={CHAMP}
        />
      </div>
      <div style={{ flexShrink: 0 }}>
        <div style={LIBELLE}>Pays d’origine</div>
        <div style={{ ...CHAMP, background: '#F2F5F4', color: '#5D6B66', display: 'flex', alignItems: 'center' }}>
          {profil.pays}
        </div>
        <div style={AIDE}>
          <PhrasePaysOrigine />
        </div>
      </div>
      <div style={{ flexShrink: 0 }}>
        <div style={LIBELLE}>Statut</div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {edition.statuts.map((st) => (
            <Fragment key={st.valeur}>
              <button
                type="button"
                onClick={st.onChoisir}
                aria-pressed={st.choisi}
                data-k01-statut={st.valeur}
                style={{
                  minHeight: '40px',
                  padding: '0 16px',
                  borderRadius: '999px',
                  font: 'inherit',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: st.choisi ? '#16785E' : '#fff',
                  color: st.choisi ? '#fff' : '#16211D',
                  border: `1px solid ${st.choisi ? '#16785E' : '#E6EBE9'}`,
                }}
              >
                {st.libelle}
              </button>
            </Fragment>
          ))}
        </div>
      </div>
    </>
  );
}

/** « Profil visible hors connexion » : la rangée d'interrupteur, même dessin que ses voisines du cadre mobile. */
export function VisibiliteMobile({ edition }: { readonly edition: EditionProfil }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 0' }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: '13.5px', fontWeight: 700 }}>Profil visible hors connexion</div>
        <div style={{ fontSize: '12px', color: '#5D6B66', marginTop: '2px', lineHeight: 1.45 }}>
          Nom, ville et phase seulement
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={edition.visible}
        onClick={edition.onVisible}
        aria-label="Profil visible hors connexion"
        data-k01-visible=""
        style={{
          width: '46px',
          height: '26px',
          borderRadius: '999px',
          background: edition.visible ? '#16785E' : '#CBD5D1',
          position: 'relative',
          flexShrink: 0,
          border: 'none',
          padding: 0,
          cursor: 'pointer',
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: '3px',
            left: edition.visible ? '23px' : '3px',
            width: '20px',
            height: '20px',
            borderRadius: '999px',
            background: '#fff',
          }}
        />
      </button>
    </div>
  );
}
