/**
 * `/stories/mes-stories` N'EST PAS UNE STORY — ET LA FENÊTRE NE DOIT PAS L'OUVRIR.
 *
 * Le créneau `@fenetre` intercepte `/stories/:id` depuis une page de l'application. Sans cette route, l'adresse
 * `/stories/mes-stories` (la liste des stories du membre) était prise pour une story d'identifiant « mes-stories » : une
 * fenêtre plein écran s'ouvrait par-dessus la page avec « Chargement de la story… », sans jamais rien charger.
 *
 * Un segment fixe l'emporte sur `[id]` : cette page rend `null` dans le créneau, et la page ordinaire
 * (`stories/mes-stories/page.tsx`) s'affiche normalement dans `children`.
 */
export default function PasUneFenetre() {
  return null;
}
