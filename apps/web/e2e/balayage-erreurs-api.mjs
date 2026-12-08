/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ BALAYAGE DES ERREURS API — CHAQUE PAGE, COMBIEN DE REQUÊTES, LESQUELLES ÉCHOUENT ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * AJOUT du 2026-12-08. `balayage-mobile.mjs` mesure la mise en page et `balayage-clics.mjs` les gestes ; AUCUN des deux
 * ne regardait ce que l'API répond. Résultat : « Une erreur est survenue de notre côté » est restée en production
 * pendant des jours sans qu'aucun contrôle ne la voie. Ce script ouvre chaque route membre avec un compte monté et
 * relève, par page :
 *
 *   · les réponses API en échec (`>= 400`), avec la méthode et la route ;
 *   · le NOMBRE de requêtes parties au chargement (au-delà de `--max-requetes`, défaut 25, c'est une boucle ou un
 *     chargement mal groupé : la limite est de 120 par minute et par membre, et une page qui la consomme fait échouer
 *     toutes les suivantes en `429`) ;
 *   · le bandeau « Une erreur est survenue » à l'écran — c'est la phrase d'une `ApiShapeError` (la réponse n'a pas la
 *     forme promise : `items.0.handle`, un pseudo avec un point… voir `lib/api/errors.ts`), pas d'une erreur réseau.
 *
 * Il SORT EN CODE 1 sur : un bandeau d'erreur, un `429`, un `5xx`, ou une page au-dessus du plafond de requêtes.
 * Les `401`, `403` et `404` sont listés mais ne font pas échouer : un lecteur qui n'est pas l'auteur reçoit
 * légitimement un `403`, et une route inconnue un `404`.
 *
 * ── COMMENT LE LANCER ───────────────────────────────────────────────────────
 *
 *   # API lancée AVEC la limitation de débit (RATE_LIMIT_ENABLED=true), sinon les 429 sont invisibles,
 *   # et une version de production du web (`next build && next start`) : `next dev` met 15 à 90 s par route.
 *   # Depuis apps/web :
 *   API=http://localhost:3001/v1 WEB=http://localhost:3210 node e2e/balayage-erreurs-api.mjs
 *
 *   --largeur=390          largeur du navigateur (défaut 390)
 *   --seulement=messages   routes dont le chemin contient l'un de ces textes (sans « / » en tête sous Git Bash,
 *                          qui le réécrit en chemin Windows)
 *   --max-requetes=25      plafond de requêtes par page
 *   --attente=4000         durée de vie de chaque page avant de compter, en ms (une boucle se voit dans le temps)
 *   CHROMIUM=…             exécutable du navigateur (défaut : celui de Playwright)
 *
 * ⚠ Budget OTP : deux numéros neufs par passe, et l'API limite l'envoi de codes à 10 par heure et par adresse.
 */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const { monterMembre, semer, pages, routeDe, resoudre } = await import(
  pathToFileURL(join(ICI, 'balayage-mobile.mjs')).href
);

const ARGS = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a) => a.replace(/^--/, '').split('='))
    .map(([k, v]) => [k, v ?? true]),
);
const WEB = process.env.WEB ?? 'http://localhost:3100';
const LARGEUR = Number(ARGS.largeur ?? 390);
const MAX_REQUETES = Number(ARGS['max-requetes'] ?? 25);
const ATTENTE_MS = Number(ARGS.attente ?? 4_000);
const APP = join(ICI, '..', 'src', 'app');

const a = await monterMembre('Awa Konaté');
const b = await monterMembre('Kofi Boateng', true);
const ids = await semer(a, b);

const routes = [
  ...new Set(
    pages(APP)
      .map(routeDe)
      .filter((r) => r.groupe === '(app)' || r.groupe === '(onboarding)')
      .map((r) => r.route),
  ),
].sort();

const navigateur = await chromium.launch(
  process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {},
);
const contexte = await navigateur.newContext({
  viewport: { width: LARGEUR, height: 900 },
  isMobile: LARGEUR < 700,
  hasTouch: LARGEUR < 700,
});
await contexte.addCookies([a.cookie]);
const page = await contexte.newPage();

let courant = '';
const echecs = new Map();
const compte = new Map();
page.on('response', (r) => {
  const url = r.url();
  if (!url.includes('/v1/') || r.request().method() === 'OPTIONS') return;
  compte.set(courant, (compte.get(courant) ?? 0) + 1);
  if (r.status() >= 400) {
    const cle = `${r.request().method()} ${new URL(url).pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ':id')} → ${r.status()}`;
    const liste = echecs.get(courant) ?? new Map();
    liste.set(cle, (liste.get(cle) ?? 0) + 1);
    echecs.set(courant, liste);
  }
});

const bilan = [];
for (const modele of routes) {
  const url = resoudre(modele, ids, a, b);
  if (url === null || url.includes('inconnu')) continue;
  if (
    ARGS.seulement &&
    !String(ARGS.seulement)
      .split(',')
      .some((x) => url.includes(x))
  )
    continue;
  courant = url;
  let bandeau = false;
  try {
    await page.goto(`${WEB}${url}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => {});
    // Une boucle se voit dans le temps : on laisse la page vivre quelques secondes avant de compter.
    await page.waitForTimeout(ATTENTE_MS);
    bandeau = await page.evaluate(() => /Une erreur est survenue/i.test(document.body.innerText));
  } catch (e) {
    bilan.push({ url, navigation: String(e.message).slice(0, 80) });
    continue;
  }
  const liste = echecs.get(url);
  bilan.push({
    url,
    bandeau,
    requetes: compte.get(url) ?? 0,
    echecs: liste ? [...liste.entries()].map(([k, n]) => (n > 1 ? `${k} ×${n}` : k)) : [],
  });
}
await navigateur.close();

let fautes = 0;
for (const x of bilan) {
  if (x.navigation) {
    fautes += 1;
    console.log(`NAV    ${x.url} — ${x.navigation}`);
    continue;
  }
  const graves = x.echecs.filter((e) => / → (429|5\d\d)( ×\d+)?$/.test(e));
  const trop = x.requetes > MAX_REQUETES;
  const marque = x.bandeau || graves.length > 0 || trop;
  if (marque) fautes += 1;
  if (marque || x.echecs.length > 0) {
    console.log(
      `${marque ? 'ÉCHEC ' : 'info  '} ${x.url} — ${x.requetes} requêtes${x.bandeau ? ' · bandeau d’erreur affiché' : ''}${trop ? ` · AU-DESSUS DE ${MAX_REQUETES}` : ''}`,
    );
    for (const e of x.echecs) console.log(`         ${e}`);
  }
}
const total = bilan.reduce((s, x) => s + (x.requetes ?? 0), 0);
console.log(
  `\n${bilan.length} pages — ${total} requêtes API au total — ${fautes} page(s) en échec`,
);
process.exit(fautes === 0 ? 0 : 1);
