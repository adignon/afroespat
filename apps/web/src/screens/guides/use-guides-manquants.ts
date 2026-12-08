'use client';

import type { MissingQueryView } from '@/screens/a03/data';

/**
 * « GUIDES MANQUANTS · Recherché sans résultat ce mois-ci » — PLUS D'APPEL RÉSEAU.
 *
 * `GET /search/zero-results` n'existe plus pour les membres : la route est réservée à
 * l'équipe (`GET /v1/admin/search/zero-results`, voir `search.controller.ts`), parce que la
 * liste des recherches sans résultat expose ce que les AUTRES membres ont cherché. Le
 * panneau l'appelait encore à chaque chargement de `/guides` et recevait un `404`, avalé en
 * silence (un encart ne mérite pas un bandeau d'erreur). Mesuré avec la limitation active :
 * une requête perdue par chargement, comptée dans le quota de 120 par minute.
 *
 * Le crochet garde sa signature : la liste est toujours vide, donc le panneau reste caché,
 * exactement comme lorsque l'API répondait une liste vide (`A03_GUIDES_MANQUANTS` dans le
 * générateur). Le jour où un encart membre sera décidé (sans exposer les requêtes d'autrui),
 * c'est ici qu'il se branchera.
 */
const AUCUN: readonly MissingQueryView[] = [];

export function useGuidesManquants(): readonly MissingQueryView[] | null {
  return AUCUN;
}
