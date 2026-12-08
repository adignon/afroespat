import { redirect } from 'next/navigation';

/**
 * « MES ALERTES » MIS EN PAUSE AVEC LE LOGEMENT (2026-12-02).
 *
 * `GET /me/alerts` et ses trois écritures vivent dans `housing.controller.ts` (§2.4 définit l'alerte avec la
 * recherche de logement) : le contrôleur est désactivé, donc la page recevait un `404` à chaque chargement. Les
 * anciens liens arrivent ici et sont envoyés vers l'emploi. Pour la remettre : restaurer cette page depuis git
 * (`AlertesEcran`), l'entrée « Mes alertes » (`rail/menus.ts`, `screens/services/navigation.ts`, le panneau généré
 * — retirer `tools/adaptations/logement-en-pause.mjs`) et le contrôleur API (`app.module.ts`).
 */
export default function AlertesPage(): never {
  redirect('/services/emploi');
}
