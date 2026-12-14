/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ MESSAGERIE — LE CRAYON DEVIENT « NOUVEAU MESSAGE »                         ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur : « /messages : le bouton avec une icône "pencil" n'est pas
 * fonctionnel. Il est censé faire quoi ? » — Réponse : ouvrir un nouveau message
 * avec un contact.
 *
 * La maquette dessine ce crayon comme un `<span>` de 40 px sans geste, sur la liste
 * d'ordinateur ET sur celle du téléphone. On le remplace par `BoutonNouveauMessage`
 * (`components/messagerie/bouton-nouveau-message.tsx`), qui porte le même dessin et
 * ouvre le choix d'un contact.
 *
 * Ancré sur le tracé du crayon : sans lui (autre écran), l'adaptation ne fait rien.
 */

const CRAYON =
  /<span style=\{\{ width: "40px", height: "40px", borderRadius: "999px", background: "#EEF2F0", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" \}\}><svg[^>]*><path d="M4 20h4L19 9l-4-4L4 16z" \/><\/svg><\/span>/g;

export const CRAYON_NOUVEAU_MESSAGE = {
  screens: ['M01', 'M01BLOQUE'],
  nom: 'CRAYON_NOUVEAU_MESSAGE',
  why: 'Le crayon de la liste des conversations était un <span> inerte : il ouvre maintenant le choix d’un contact.',
  provides: [],
  apply(jsx) {
    CRAYON.lastIndex = 0;
    if (!CRAYON.test(jsx)) return { jsx, applied: false };
    CRAYON.lastIndex = 0;
    return { jsx: jsx.replace(CRAYON, '<BoutonNouveauMessage />'), applied: true };
  },
};

export const ADAPTATIONS_MESSAGERIE_LOT3 = [CRAYON_NOUVEAU_MESSAGE];

export const AJOUTS_MESSAGERIE_LOT3 = {
  BoutonNouveauMessage: '@/components/messagerie/bouton-nouveau-message',
};
