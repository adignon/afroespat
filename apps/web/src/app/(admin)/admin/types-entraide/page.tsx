import { redirect } from 'next/navigation';

/**
 * Les types d'entraide ne sont plus une page du menu : ils sont un onglet de « Référentiels » (`/admin/referentiels`).
 * Cette adresse reste pour les signets et renvoie là où l'écran vit désormais.
 */
export default function Page() {
  redirect('/admin/referentiels');
}
