'use client';

import { useState } from 'react';

/**
 * LE BOUTON DU BAS DU RAIL : SE DÉCONNECTER.
 *
 * Le porteur : « remplace le bouton de thème light par un bouton de déconnexion ». La maquette dessine
 * en bas du rail une pastille blanche (un engrenage/soleil, sans geste) : elle est remplacée par ce
 * bouton, de même taille et même teinte.
 *
 * `logout()` ferme la session côté serveur, puis efface le jeton QUOI QU'IL ARRIVE (un `401` est
 * toléré : la session était déjà coupée). On repart ensuite sur `/connexion` par un chargement complet
 * pour ne garder aucun état du membre en mémoire.
 */
export function BoutonDeconnexionRail({
  couleur = '#0F5C48',
  fond = '#fff',
}: {
  readonly couleur?: string;
  readonly fond?: string;
}) {
  const [encours, setEncours] = useState(false);

  const deconnecter = async (): Promise<void> => {
    if (encours) return;
    setEncours(true);
    try {
      const { logout } = await import('@/lib/api/index');
      await logout();
    } catch {
      // Le jeton est déjà effacé par `logout()` ; on quitte quand même l'espace membre.
    }
    window.location.assign('/connexion');
  };

  return (
    <button
      type="button"
      onClick={() => void deconnecter()}
      disabled={encours}
      aria-label="Se déconnecter"
      title="Se déconnecter"
      style={{
        height: '48px',
        borderRadius: '16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: couleur,
        background: fond,
        border: 'none',
        padding: 0,
        font: 'inherit',
        cursor: encours ? 'default' : 'pointer',
        opacity: encours ? 0.6 : 1,
        width: '100%',
      }}
    >
      <svg
        width="19"
        height="19"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9" />
      </svg>
    </button>
  );
}
