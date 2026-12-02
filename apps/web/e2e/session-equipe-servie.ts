import type { Page } from '@playwright/test';

/**
 * UNE SESSION D'ÉQUIPE SERVIE, pour les specs qui éprouvent un écran et non l'authentification d'équipe.
 *
 * `FournisseurEquipe` interroge `POST /admin/auth/session` au montage et n'affiche RIEN avant la réponse (un squelette
 * de page, puis le rail et l'écran). Un `401` renvoie vers la connexion ; une erreur serveur laisse le squelette. Une
 * spec qui sert ou fait échouer les autres routes d'équipe doit donc servir celle-ci, au format exact du contrat
 * (`adminStaffSessionResponseSchema`). À enregistrer APRÈS un motif générique couvrant tout `/v1/admin` : Playwright donne la
 * priorité à la route déclarée en dernier.
 */
export async function servirUneSessionEquipe(page: Page, role = 'SUPER_ADMIN'): Promise<void> {
  await page.route('**/v1/admin/auth/session', (r) =>
    r.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        staffId: '01a1ffff-0000-7000-8000-000000000001',
        role,
        sessionId: '01a1ffff-0000-7000-8000-000000000002',
        displayName: 'Équipe éprouvée',
      }),
    }),
  );
}
