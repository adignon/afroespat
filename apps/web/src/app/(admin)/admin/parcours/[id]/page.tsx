import { ScreenFrames } from '@/screens/frames';
import { D06Desktop } from '@/screens/d06/desktop.generated';

/**
 * D06 — la page d'UN parcours (`/admin/parcours/:id`) : ses versions et l'éditeur de ses étapes.
 *
 * C'est la même planche que `/admin/parcours` (la liste) : `ContenuModeles` lit l'identifiant de l'adresse et choisit
 * entre la liste et la page du parcours. Le rail garde « Parcours » allumé dans les deux cas.
 */
export default function Page() {
  return <ScreenFrames screen="D06" desktop={<D06Desktop />} />;
}
