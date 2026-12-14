import { MesStories } from '@/components/mes-stories';
import { FenetrePleine } from '../../fenetre-pleine';

/**
 * `/stories/mes-stories` OUVERT DEPUIS UNE PAGE DU GROUPE — LA LISTE S'AFFICHE, ELLE NE DISPARAÎT PAS.
 *
 * Le créneau `@fenetre` intercepte `/stories/:id` quand on y arrive par un lien. Cette route existe pour que
 * `mes-stories` ne soit pas pris pour l'identifiant d'une story. Elle rendait `null`, et c'était le défaut : lors d'une
 * navigation douce, l'interception remplace le créneau MAIS laisse `children` sur la page d'origine. Résultat, le
 * bouton « Mes stories » du ruban (web et mobile) ne montrait rien — la page ne s'ouvrait qu'après un rechargement,
 * quand l'adresse est servie en entier par `stories/mes-stories/page.tsx`.
 *
 * Elle rend donc le même composant que la page entière, dans la même coque que « Nouvelle story » : une seule manière
 * d'afficher la liste, et Échap ou le voile ramènent au fil.
 */
export default function Page() {
  return (
    <FenetrePleine>
      <MesStories />
    </FenetrePleine>
  );
}
