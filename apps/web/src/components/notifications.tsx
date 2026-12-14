'use client';

import toast, { Toaster } from 'react-hot-toast';

/**
 * LES NOTIFICATIONS DU PRODUIT — `react-hot-toast`, dans sa présentation STANDARD.
 *
 * Le porteur : « Change les notifications comme ça s'affiche et utilise react-hot-toast dans tout le projet et
 * l'administration. » La première version dessinait elle-même ses cartes (`toast.custom`) : seule la mécanique de la
 * bibliothèque servait, et le rendu — une bande en bas, au-dessus de la barre d'onglets — n'était pas celui que la
 * bibliothèque donne. Ici on prend son rendu : carte blanche, icône de succès ou d'erreur animée, apparition en haut de
 * l'écran. Seules les couleurs des icônes sont celles du produit (vert `#16785E`, terre cuite `#E0733A`).
 *
 * ── UN SEUL CHEMIN POUR TOUT LE PROJET ──────────────────────────────────────
 *
 * `notifyError` et `notifySuccess` sont les deux seules portes. Les écrans membres les appellent directement ;
 * l'administration passe par `useGeste` (`components/admin/ui.tsx`), qui les appelle à son tour. Il n'existe donc plus
 * de bandeau de résultat dessiné à la main, ni côté membre ni côté équipe.
 *
 * ── CE QUE LES TESTS ET LES LECTEURS D'ÉCRAN ATTENDENT ──────────────────────
 *
 * Le message est enveloppé dans un `<span data-flow-error>` (refus) ou `<span data-flow-ok>` (confirmation) : trois
 * specs e2e s'en servent, parce que Next pose son PROPRE `role="alert"` (l'annonceur de route, vide au chargement) et
 * qu'un sélecteur sur le rôle tombe une fois sur deux sur lui. Un refus est annoncé en `assertive`, une confirmation en
 * `polite`.
 *
 * `id` dérivé du message : deux notifications identiques qui se suivent se remplacent au lieu de s'empiler.
 */

const VERT = '#16785E';
const TERRE = '#E0733A';

export function notifyError(message: string): void {
  toast.error(<span data-flow-error="">{message}</span>, {
    id: `refus:${message}`,
    duration: 7000,
    iconTheme: { primary: TERRE, secondary: '#fff' },
    ariaProps: { role: 'alert', 'aria-live': 'assertive' },
  });
}

export function notifySuccess(message: string): void {
  toast.success(<span data-flow-ok="">{message}</span>, {
    id: `ok:${message}`,
    duration: 4000,
    iconTheme: { primary: VERT, secondary: '#fff' },
    ariaProps: { role: 'status', 'aria-live': 'polite' },
  });
}

/**
 * Le réceptacle, monté une fois dans le layout racine : il ne rend aucun nœud tant qu'aucune notification n'existe, et
 * sert les trois zones (membre, équipe, public) avec la même file.
 *
 * En HAUT : c'est la place standard de la bibliothèque, et la barre d'onglets du téléphone reste libre. La carte ne
 * capte aucun clic (`pointerEvents: none`) : elle ne doit jamais intercepter le bouton qu'on vient d'utiliser.
 */
export function Notifications() {
  return (
    <Toaster
      position="top-center"
      gutter={10}
      containerStyle={{ top: 'calc(env(safe-area-inset-top, 0px) + 16px)', left: 16, right: 16 }}
      toastOptions={{
        style: {
          maxWidth: '520px',
          borderRadius: '14px',
          border: '1px solid #E6EBE9',
          color: '#16211D',
          fontSize: '14px',
          fontWeight: 600,
          lineHeight: 1.5,
          pointerEvents: 'none',
        },
      }}
    />
  );
}
