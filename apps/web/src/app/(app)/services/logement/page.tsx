import { redirect } from 'next/navigation';

/**
 * LOGEMENT MIS EN PAUSE (2026-12-02) — la rubrique est retirée pour le moment.
 *
 * Les anciens liens (`/services/logement`, rail « Services », accueil) arrivent ici et sont
 * envoyés vers l'emploi. Pour la remettre : restaurer l'ancienne page depuis git
 * (`ListeLogementEcran`, `filtreLogement`), l'entrée du rail (`rail/menus.ts`), l'onglet
 * (`screens/services/navigation.ts`) et le contrôleur API (`app.module.ts`).
 */
export default function LogementListePage(): never {
  redirect('/services/emploi');
}
