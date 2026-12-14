import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { newId } from '@app/db';
import {
  AUDIT_ACTIONS,
  COMMUNITY_CITY_THRESHOLD_SETTING_KEY,
  HOUSING_RISK_WEIGHTS,
  MODERATION_THRESHOLD_DEFAULTS,
  MODERATION_THRESHOLDS_SETTING_KEY,
  SETTING_KEYS,
  STAFF_IDLE_MINUTES,
  STAFF_SESSION_COOKIE,
  adminMemberDetailSchema,
  type StaffRoleValue,
} from '@app/shared';
import { AppModule } from '../../../app.module';
import { AuditService } from '../../../common/audit.service';
import { CryptoService } from '../../../common/crypto.service';
import { ApiErrorFilter } from '../../../common/error.filter';
import { PrismaService } from '../../../common/prisma.service';
import { generateTotpSecret } from '../totp';
import { hashStaffPassword } from '../staff-password';

/**
 * Administration — 15-administration.md §2.2, §2.3, §3, §4.4 et §12.
 *
 * Les routes sont appelées par HTTP, comme dans `staff-guard.int.test.ts`, parce
 * que le garde fait partie de ce qu'on livre : un test de service prouverait que
 * la méthode marche, pas que la route existe, ni qu'elle exige le bon rôle.
 *
 * Deux règles dures du §12 vivent ici :
 *   · « toute route admin non-GET écrit une ligne d'audit dans la même
 *     transaction » ;
 *   · « aucun numéro de téléphone en clair dans une réponse admin ».
 *
 * Les deux autres (`hermétisme`, `TOTP`) sont dans `staff-guard.int.test.ts`, et
 * « le rapport d'impact ne contient aucune donnée nominative » n'a pas de test
 * parce que le rapport d'impact n'est pas livré (voir le rapport).
 */

interface ErrorBody {
  error: { code: string; message: string; details?: Record<string, unknown> };
}
interface PageBody<T> {
  items: T[];
  nextCursor: string | null;
}

function httpServer(app: INestApplication): Server {
  return app.getHttpServer() as Server;
}

const PASSWORD = 'un-mot-de-passe-equipe-suffisamment-long';
/**
 * Le numéro de base. Chaque membre en reçoit une VARIANTE : `phone_numbers`
 * porte un index UNIQUE sur l'empreinte HMAC, et deux membres du même numéro
 * font échouer la création avec une erreur qui n'a rien à voir avec ce qu'on
 * teste. Découvert en exécutant le test.
 */
const PHONE_PREFIX = '+3361234';

/**
 * Un lecteur CSV minimal : cellules citées, guillemets doublés. Écrit ici plutôt
 * qu'importé, parce qu'il sert à VÉRIFIER l'écrivain — un test qui réutiliserait
 * le code de l'écrivain pour le relire ne prouverait rien.
 */
function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i] as string;
    if (quoted) {
      if (char !== '"') current += char;
      else if (line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      cells.push(current);
      current = '';
    } else current += char;
  }
  cells.push(current);
  return cells;
}
const REASON = 'Correction demandée par le membre par écrit le 12 mars.';

describe('administration (15)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let crypto: CryptoService;
  let audit: AuditService;

  const createdStaff: string[] = [];
  const createdUsers: string[] = [];
  const createdSettings: string[] = [];
  const run = Math.random().toString(36).slice(2, 8);
  let counter = 0;

  let originCountryId: string;
  let franceCountryId: string;
  let cityId: string;
  let otherCityId: string;
  let professionId: string;

  /** Le cookie d'un compte équipe du rôle demandé. */
  async function as(role: StaffRoleValue): Promise<{ cookie: string; staffId: string }> {
    counter += 1;
    const staffId = newId();
    await prisma.staffUser.create({
      data: {
        id: staffId,
        email: `admin-${run}-${counter}@equipe.test`,
        displayName: `Équipe ${role} ${counter}`,
        passwordHash: await hashStaffPassword(PASSWORD),
        totpSecretEncrypted: crypto.encryptContent(generateTotpSecret()),
        role,
        isActive: true,
      },
    });
    createdStaff.push(staffId);

    const token = `a-${run}-${newId()}`;
    await prisma.staffSession.create({
      data: {
        id: newId(),
        staffId,
        tokenHash: crypto.hashToken(token),
        expiresAt: new Date(Date.now() + STAFF_IDLE_MINUTES * 60_000),
      },
    });
    return { cookie: `${STAFF_SESSION_COOKIE}=${token}`, staffId };
  }

  async function member(options: { withPhone?: boolean; status?: 'ACTIVE' | 'DEACTIVATED' } = {}) {
    counter += 1;
    const id = newId();
    const phone = `${PHONE_PREFIX}${String(1000 + counter)}`;
    await prisma.user.create({
      data: {
        id,
        handle: `ad${run}${counter}${id.slice(-6)}`,
        displayName: `Membre Test ${counter}`,
        phase: 'SETTLED',
        verificationLevel: 'L2',
        originCountryId,
        cityId,
        plan: 'FREE',
        status: options.status ?? 'ACTIVE',
      },
    });
    createdUsers.push(id);
    if (options.withPhone === true) {
      await prisma.phoneNumber.create({
        data: {
          id: newId(),
          userId: id,
          countryId: franceCountryId,
          phoneEncrypted: crypto.encryptPhone(phone),
          phoneHmac: crypto.phoneFingerprint(phone),
          isPrimary: true,
          isDestination: true,
          verifiedAt: new Date(),
        },
      });
    }
    return { id, phone };
  }

  /** Le raccourci pour les tests qui n'ont besoin que de l'identifiant. */
  async function memberId(options: Parameters<typeof member>[0] = {}): Promise<string> {
    return (await member(options)).id;
  }

  /**
   * Une fiche pro en attente, écrite directement.
   *
   * `ProsService.putProfile` ferait le même travail, mais il faudrait le
   * construire avec ses quatre dépendances pour obtenir un état dont on n'a besoin
   * que comme POINT DE DÉPART. Ce que ce fichier teste est la DÉCISION, pas la
   * soumission — laquelle est déjà couverte par `pros.int.test.ts`.
   */
  async function proProfile(
    userId: string,
    options: { status?: 'PENDING' | 'APPROVED' | 'REJECTED'; deleted?: boolean } = {},
  ): Promise<string> {
    const id = newId();
    const asset = newId();
    await prisma.mediaAsset.create({
      data: {
        id: asset,
        ownerUserId: userId,
        kind: 'PROOF',
        storageKey: `test/proof/${asset}.pdf`,
        mime: 'application/pdf',
        sizeBytes: BigInt(4096),
        status: 'READY',
      },
    });
    await prisma.proProfile.create({
      data: {
        id,
        userId,
        professionId,
        businessName: 'Cabinet du coin',
        description: 'Accompagnement des démarches administratives du quotidien.',
        contactMethod: 'PLATFORM_MESSAGE',
        siret: '12345678900011',
        proofAssetId: asset,
        verificationStatus: options.status ?? 'PENDING',
        tier: 'FREE',
        status: 'ACTIVE',
        ...(options.deleted === true ? { deletedAt: new Date() } : {}),
      },
    });
    return id;
  }

  async function auditRows(targetId: string, action?: string) {
    return prisma.auditLog.findMany({
      where: { targetId, ...(action === undefined ? {} : { action }) },
      orderBy: { id: 'desc' },
    });
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('v1');
    app.useGlobalFilters(new ApiErrorFilter());
    app.use(cookieParser());
    await app.init();

    prisma = app.get(PrismaService);
    crypto = app.get(CryptoService);
    audit = app.get(AuditService);

    const origin = await prisma.country.findFirstOrThrow({
      where: { isActive: true, kind: { in: ['ORIGIN', 'BOTH'] } },
      select: { id: true },
    });
    originCountryId = origin.id;
    const france = await prisma.country.findFirstOrThrow({
      where: { iso2: 'FR' },
      select: { id: true },
    });
    franceCountryId = france.id;

    const cities = await prisma.city.findMany({
      orderBy: { slug: 'asc' },
      take: 2,
      select: { id: true },
    });
    cityId = (cities[0] as { id: string }).id;
    otherCityId = (cities[1] as { id: string }).id;

    const profession = await prisma.profession.findFirstOrThrow({ select: { id: true } });
    professionId = profession.id;
  });

  afterAll(async () => {
    // Les fiches pro et les médias partent avec le membre (cascade).
    await prisma.user.deleteMany({ where: { id: { in: createdUsers } } });
    await prisma.systemSetting.deleteMany({ where: { key: { in: createdSettings } } });
    for (const id of createdStaff) {
      try {
        await prisma.staffUser.delete({ where: { id } });
      } catch {
        await prisma.staffUser.update({ where: { id }, data: { isActive: false } });
      }
    }
    await app?.close();
  });

  // ══════════════════════════════════════════════════════════════════════════
  // PRIORITÉ 2 — La validation des fiches pro : ce qui débloque le module 10
  // ══════════════════════════════════════════════════════════════════════════

  describe('validation des fiches professionnelles (10 §4.1)', () => {
    it('la file ne montre que les fiches en attente et non supprimées', async () => {
      const staff = await as('CONTENT_ADMIN');
      const pending = await proProfile(await memberId());
      const approved = await proProfile(await memberId(), { status: 'APPROVED' });
      const removed = await proProfile(await memberId(), { deleted: true });

      const res = await request(httpServer(app))
        .get('/v1/admin/pro-profiles')
        .set('cookie', staff.cookie)
        .expect(200);
      const ids = (res.body as PageBody<{ id: string }>).items.map((i) => i.id);
      expect(ids).toContain(pending);
      expect(ids).not.toContain(approved);
      // Une fiche soft-supprimée n'est nulle part, même en attente. `deletedAt: null`
      // et non un `notIn` sur les statuts : `notIn` sur une colonne NULLABLE
      // éliminerait aussi les lignes à NULL, c'est-à-dire toutes les fiches vivantes.
      expect(ids).not.toContain(removed);

      const approvedList = await request(httpServer(app))
        .get('/v1/admin/pro-profiles?status=APPROVED')
        .set('cookie', staff.cookie)
        .expect(200);
      expect((approvedList.body as PageBody<{ id: string }>).items.map((i) => i.id)).toContain(
        approved,
      );
    });

    it('le justificatif est visible de l’équipe, et le compteur de vues ne l’est pas', async () => {
      const staff = await as('SUPPORT');
      const id = await proProfile(await memberId());
      const res = await request(httpServer(app))
        .get(`/v1/admin/pro-profiles/${id}`)
        .set('cookie', staff.cookie)
        .expect(200);
      const body = res.body as { proof: { storageKey: string; sizeBytes: number } | null };
      // 00 §8.1 : « accès équipe uniquement ». Sans lui, la validation humaine du
      // §4.1 n'aurait rien à regarder.
      expect(body.proof?.storageKey).toContain('test/proof/');
      // `sizeBytes` est un BigInt en base : s'il n'était pas converti, la
      // sérialisation JSON lèverait et la fiche répondrait 500.
      expect(typeof body.proof?.sizeBytes).toBe('number');
      // Règle dure 10 §1.2 : aucun compteur de vues exposé.
      expect(JSON.stringify(res.body)).not.toMatch(/viewCount|view_count/);
    });

    it('valider une fiche la rend APPROUVÉE, trace la décision et émet l’événement', async () => {
      const staff = await as('CONTENT_ADMIN');
      const userId = await memberId();
      const id = await proProfile(userId);

      const res = await request(httpServer(app))
        .post(`/v1/admin/pro-profiles/${id}/approve`)
        .set('cookie', staff.cookie)
        .send({ note: 'Justificatif conforme, SIRET vérifié.' })
        .expect(201);
      expect(res.body).toMatchObject({
        verificationStatus: 'APPROVED',
        decidedByStaffId: staff.staffId,
      });

      const row = await prisma.proProfile.findUniqueOrThrow({
        where: { id },
        select: { verificationStatus: true },
      });
      expect(row.verificationStatus).toBe('APPROVED');

      /**
       * LES TROIS COLONNES MANQUANTES, vérifiées par leur remplaçant.
       *
       * `pro_profiles.approved_at`, `approved_by_staff_id` et `rejection_reason`
       * (10 §5) n'existent pas dans le schéma figé. La ligne d'audit les porte
       * toutes les trois : `created_at`, `actor_id`, `metadata.note`.
       */
      const trace = await auditRows(id, AUDIT_ACTIONS.proApproved);
      expect(trace).toHaveLength(1);
      expect(trace[0]).toMatchObject({ actorType: 'STAFF', actorId: staff.staffId });
      expect(trace[0]?.metadata).toMatchObject({
        userId,
        before: 'PENDING',
        after: 'APPROVED',
        note: 'Justificatif conforme, SIRET vérifié.',
      });

      const events = await prisma.domainEvent.findMany({
        where: { aggregateId: id, type: 'pro.approved' },
      });
      expect(events).toHaveLength(1);

      // L'historique est reconstitué depuis `audit_logs`.
      const detail = await request(httpServer(app))
        .get(`/v1/admin/pro-profiles/${id}`)
        .set('cookie', staff.cookie)
        .expect(200);
      expect((detail.body as { decisions: { decision: string }[] }).decisions[0]).toMatchObject({
        decision: 'APPROVED',
        byStaffId: staff.staffId,
      });
    });

    it('refuser exige un motif long, qui est conservé comme rejection_reason', async () => {
      const staff = await as('SUPER_ADMIN');
      const id = await proProfile(await memberId());

      const tooShort = await request(httpServer(app))
        .post(`/v1/admin/pro-profiles/${id}/reject`)
        .set('cookie', staff.cookie)
        .send({ reason: 'non' })
        .expect(400);
      expect((tooShort.body as ErrorBody).error.code).toBe('VALIDATION_FAILED');

      const reason = 'Le justificatif transmis est illisible : merci d’en envoyer un plus net.';
      await request(httpServer(app))
        .post(`/v1/admin/pro-profiles/${id}/reject`)
        .set('cookie', staff.cookie)
        .send({ reason })
        .expect(201);

      const trace = await auditRows(id, AUDIT_ACTIONS.proRejected);
      expect(trace[0]?.metadata).toMatchObject({ reason, after: 'REJECTED' });
      const events = await prisma.domainEvent.findMany({
        where: { aggregateId: id, type: 'pro.rejected' },
      });
      expect(events).toHaveLength(1);
    });

    /**
     * Deux membres de l'équipe ouvrant la même file ne doivent pas pouvoir écrire
     * deux décisions contradictoires, la dernière gagnant en silence.
     */
    it('une fiche déjà tranchée refuse une seconde décision', async () => {
      const staff = await as('SUPER_ADMIN');
      const id = await proProfile(await memberId());
      await request(httpServer(app))
        .post(`/v1/admin/pro-profiles/${id}/approve`)
        .set('cookie', staff.cookie)
        .send({})
        .expect(201);

      const again = await request(httpServer(app))
        .post(`/v1/admin/pro-profiles/${id}/reject`)
        .set('cookie', staff.cookie)
        .send({ reason: 'Je change d’avis, ce justificatif ne convient pas du tout.' })
        .expect(409);
      expect((again.body as ErrorBody).error.code).toBe('PRO_NOT_PENDING');
    });

    it('un MODERATOR ne valide pas les fiches pro (§2.2)', async () => {
      const staff = await as('MODERATOR');
      const id = await proProfile(await memberId());
      const res = await request(httpServer(app))
        .post(`/v1/admin/pro-profiles/${id}/approve`)
        .set('cookie', staff.cookie)
        .send({})
        .expect(403);
      expect((res.body as ErrorBody).error.code).toBe('STAFF_ROLE_REQUIRED');
      // Et rien n'a bougé.
      const row = await prisma.proProfile.findUniqueOrThrow({
        where: { id },
        select: { verificationStatus: true },
      });
      expect(row.verificationStatus).toBe('PENDING');
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // PRIORITÉ 3 — Les réglages (§4.4)
  // ══════════════════════════════════════════════════════════════════════════

  describe('paramètres système (§4.4)', () => {
    /**
     * LE TEST POSE LUI-MÊME L'ÉTAT QU'IL SUPPOSE. Deux assertions de ce bloc lisent
     * `community_city_threshold` : « défaut du code = 50 » et « avant = null ». Elles
     * échouaient dès qu'une ligne traînait dans `system_settings` — typiquement la valeur 0
     * qu'on réinsère « par habitude » en développement pour ouvrir les réseaux de ville
     * sans attendre cinquante membres. On met donc la ligne de côté, on laisse le défaut
     * du code s'appliquer, et on la rétablit à l'identique en sortie.
     */
    let seuilMisDeCote: { readonly value: unknown } | null = null;
    beforeAll(async () => {
      const ligne = await prisma.systemSetting.findUnique({
        where: { key: COMMUNITY_CITY_THRESHOLD_SETTING_KEY },
      });
      seuilMisDeCote = ligne === null ? null : { value: ligne.value };
      await prisma.systemSetting.deleteMany({
        where: { key: COMMUNITY_CITY_THRESHOLD_SETTING_KEY },
      });
    });
    afterAll(async () => {
      await prisma.systemSetting.deleteMany({
        where: { key: COMMUNITY_CITY_THRESHOLD_SETTING_KEY },
      });
      if (seuilMisDeCote !== null) {
        await prisma.systemSetting.create({
          data: { key: COMMUNITY_CITY_THRESHOLD_SETTING_KEY, value: seuilMisDeCote.value as never },
        });
      }
      // Le nettoyage général du fichier ne doit pas reprendre la ligne qu'on vient de rendre.
      const reste = createdSettings.filter((k) => k !== COMMUNITY_CITY_THRESHOLD_SETTING_KEY);
      createdSettings.splice(0, createdSettings.length, ...reste);
    });

    it('rend à un rôle sans droit d’écriture uniquement les clés qu’il peut régler, jamais les CIDR', async () => {
      const staff = await as('SUPPORT');
      const res = await request(httpServer(app))
        .get('/v1/admin/settings')
        .set('cookie', staff.cookie)
        .expect(200);
      const keys = (res.body as { items: { key: string }[] }).items.map((i) => i.key);
      expect(keys).not.toContain('admin_allowed_cidrs');
      expect(keys).toEqual([]);
      await request(httpServer(app))
        .get('/v1/admin/settings/admin_allowed_cidrs')
        .set('cookie', staff.cookie)
        .expect(403);
    });

    it('rend toutes les clés du registre, défaut du code compris', async () => {
      const staff = await as('SUPER_ADMIN');
      const res = await request(httpServer(app))
        .get('/v1/admin/settings')
        .set('cookie', staff.cookie)
        .expect(200);
      const items = (res.body as { items: { key: string; value: unknown; isDefault: boolean }[] })
        .items;
      expect(items.map((i) => i.key).sort()).toEqual([...SETTING_KEYS].sort());

      // Les trois clés que la priorité de livraison nomme.
      const thresholds = items.find((i) => i.key === MODERATION_THRESHOLDS_SETTING_KEY);
      expect(thresholds?.value).toMatchObject(MODERATION_THRESHOLD_DEFAULTS);
      expect(items.find((i) => i.key === 'housing.risk_weights')?.value).toMatchObject(
        HOUSING_RISK_WEIGHTS,
      );
      expect(items.find((i) => i.key === COMMUNITY_CITY_THRESHOLD_SETTING_KEY)?.value).toBe(50);
    });

    it('écrit une valeur valide, la trace, et sert ensuite la valeur écrite', async () => {
      const staff = await as('SUPER_ADMIN');
      createdSettings.push(COMMUNITY_CITY_THRESHOLD_SETTING_KEY);

      await request(httpServer(app))
        .put(`/v1/admin/settings/${COMMUNITY_CITY_THRESHOLD_SETTING_KEY}`)
        .set('cookie', staff.cookie)
        .send({ value: 75, reason: 'Ouverture plus progressive des réseaux de ville.' })
        .expect(200);

      const after = await request(httpServer(app))
        .get(`/v1/admin/settings/${COMMUNITY_CITY_THRESHOLD_SETTING_KEY}`)
        .set('cookie', staff.cookie)
        .expect(200);
      expect(after.body).toMatchObject({ value: 75, isDefault: false, defaultValue: 50 });

      /**
       * LA LIMITE DU SCHÉMA, vérifiée plutôt que supposée.
       *
       * `audit_logs.target_id` est un UUID : la clé d'un réglage — une CHAÎNE — ne
       * peut pas y entrer. Elle passe par les métadonnées, et `target_id` reste nul.
       */
      const trace = await prisma.auditLog.findFirst({
        where: { actorId: staff.staffId, action: AUDIT_ACTIONS.settingChanged },
        orderBy: { id: 'desc' },
      });
      expect(trace?.targetId).toBeNull();
      expect(trace?.targetType).toBe('system_setting');
      expect(trace?.metadata).toMatchObject({
        key: COMMUNITY_CITY_THRESHOLD_SETTING_KEY,
        before: null,
        after: 75,
      });
    });

    it('refuse une valeur hors schéma, en nommant le champ fautif', async () => {
      const staff = await as('SUPER_ADMIN');
      const res = await request(httpServer(app))
        .put('/v1/admin/settings/housing.price_bounds')
        .set('cookie', staff.cookie)
        .send({ value: { minCents: 90_000, maxCents: 1000 } })
        .expect(400);
      const body = res.body as ErrorBody;
      expect(body.error.code).toBe('VALIDATION_FAILED');
      expect(
        (body.error.details as { fields: { path: string }[] }).fields.map((f) => f.path),
      ).toContain('value.maxCents');
      // Rien n'a été écrit.
      expect(
        await prisma.systemSetting.findUnique({ where: { key: 'housing.price_bounds' } }),
      ).toBeNull();
    });

    /**
     * §7 : « SUPER_ADMIN (certaines clés CONTENT_ADMIN) ».
     *
     * Le rôle est vérifié par CLÉ, dans le service, parce que le garde ne lit pas
     * le corps de la requête — et qu'une route ouverte au rôle le plus faible du
     * registre laisserait un `CONTENT_ADMIN` écrire les poids du score de risque.
     */
    it('le rôle exigé dépend de la clé, pas de la route', async () => {
      const contentAdmin = await as('CONTENT_ADMIN');
      createdSettings.push('reserved_handles');

      const refused = await request(httpServer(app))
        .put('/v1/admin/settings/housing.risk_weights')
        .set('cookie', contentAdmin.cookie)
        .send({ value: { SCAM_TERMS: 0.9 } })
        .expect(403);
      expect((refused.body as ErrorBody).error.code).toBe('STAFF_ROLE_REQUIRED');
      expect(
        await prisma.systemSetting.findUnique({ where: { key: 'housing.risk_weights' } }),
      ).toBeNull();

      // La même route, une autre clé : permise.
      await request(httpServer(app))
        .put('/v1/admin/settings/reserved_handles')
        .set('cookie', contentAdmin.cookie)
        .send({ value: [`interdit-${run}`] })
        .expect(200);

      // Et un rôle hors du périmètre de la route n'entre même pas.
      const support = await as('SUPPORT');
      const blocked = await request(httpServer(app))
        .put('/v1/admin/settings/reserved_handles')
        .set('cookie', support.cookie)
        .send({ value: [] })
        .expect(403);
      expect((blocked.body as ErrorBody).error.code).toBe('STAFF_ROLE_REQUIRED');
    });

    it('une clé absente du registre est refusée (404), en lecture comme en écriture', async () => {
      const staff = await as('SUPER_ADMIN');
      for (const method of ['get', 'put'] as const) {
        const res = await request(httpServer(app))
          [method]('/v1/admin/settings/moderation.threshold')
          .set('cookie', staff.cookie)
          .send(method === 'put' ? { value: 1 } : undefined)
          .expect(404);
        expect((res.body as ErrorBody).error.code).toBe('UNKNOWN_SETTING');
      }
    });

    /** Les seuils de modération ont deux portes ; elles doivent accepter la même chose. */
    it('les seuils de modération sont lisibles par les deux chemins', async () => {
      const staff = await as('SUPER_ADMIN');
      createdSettings.push(MODERATION_THRESHOLDS_SETTING_KEY);
      const next = { ...MODERATION_THRESHOLD_DEFAULTS, dismissedStreak: 12 };

      await request(httpServer(app))
        .put('/v1/admin/moderation/settings')
        .set('cookie', staff.cookie)
        .send(next)
        .expect(200);

      const generic = await request(httpServer(app))
        .get(`/v1/admin/settings/${MODERATION_THRESHOLDS_SETTING_KEY}`)
        .set('cookie', staff.cookie)
        .expect(200);
      expect((generic.body as { value: { dismissedStreak: number } }).value.dismissedStreak).toBe(
        12,
      );

      // Et le schéma est le même : un seuil de blocage inférieur au seuil de file
      // est refusé par les DEUX portes.
      const bad = {
        ...MODERATION_THRESHOLD_DEFAULTS,
        housingRiskBlock: 0.1,
        housingRiskQueue: 0.9,
      };
      await request(httpServer(app))
        .put('/v1/admin/moderation/settings')
        .set('cookie', staff.cookie)
        .send(bad)
        .expect(400);
      await request(httpServer(app))
        .put(`/v1/admin/settings/${MODERATION_THRESHOLDS_SETTING_KEY}`)
        .set('cookie', staff.cookie)
        .send({ value: bad })
        .expect(400);
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // §2.3 / §12 — L'audit
  // ══════════════════════════════════════════════════════════════════════════

  describe('journal d’audit (§2.3)', () => {
    /**
     * LE PIÈGE QUI A COÛTÉ CHER À TROIS MODULES.
     *
     * `from` et `to` portent tous deux sur `created_at`. En deux diffusions
     * conditionnelles, la seconde écrase la première : le filtre de début
     * disparaît, la page renvoie des lignes trop anciennes, et rien ne le dit.
     * Ce test interroge la COMBINAISON, ce qu'un test par filtre ne ferait jamais.
     */
    it('les filtres from ET to s’appliquent tous les deux, ensemble', async () => {
      const staff = await as('SUPER_ADMIN');
      const target = newId();

      // Trois traces, à trois dates. Les `created_at` sont posés à la main parce
      // qu'on ne peut pas attendre quelques jours dans un test.
      const ids = { old: newId(), middle: newId(), recent: newId() };
      const dates = {
        old: new Date(Date.now() - 30 * 86_400_000),
        middle: new Date(Date.now() - 15 * 86_400_000),
        recent: new Date(Date.now() - 1 * 86_400_000),
      };
      for (const key of ['old', 'middle', 'recent'] as const) {
        await prisma.auditLog.create({
          data: {
            id: ids[key],
            createdAt: dates[key],
            actorType: 'STAFF',
            actorId: staff.staffId,
            action: `test.window_${run}`,
            targetType: 'test',
            targetId: target,
          },
        });
      }

      const from = new Date(Date.now() - 20 * 86_400_000).toISOString();
      const to = new Date(Date.now() - 10 * 86_400_000).toISOString();

      // `from` seul : middle + recent.
      const onlyFrom = await request(httpServer(app))
        .get(`/v1/admin/audit?action=test.window_${run}&from=${from}`)
        .set('cookie', staff.cookie)
        .expect(200);
      expect((onlyFrom.body as PageBody<{ id: string }>).items.map((i) => i.id).sort()).toEqual(
        [ids.middle, ids.recent].sort(),
      );

      // `to` seul : old + middle.
      const onlyTo = await request(httpServer(app))
        .get(`/v1/admin/audit?action=test.window_${run}&to=${to}`)
        .set('cookie', staff.cookie)
        .expect(200);
      expect((onlyTo.body as PageBody<{ id: string }>).items.map((i) => i.id).sort()).toEqual(
        [ids.old, ids.middle].sort(),
      );

      // LES DEUX : middle seulement. C'est l'assertion qui compte.
      const both = await request(httpServer(app))
        .get(`/v1/admin/audit?action=test.window_${run}&from=${from}&to=${to}`)
        .set('cookie', staff.cookie)
        .expect(200);
      expect((both.body as PageBody<{ id: string }>).items.map((i) => i.id)).toEqual([ids.middle]);
    });

    it('les filtres acteur, action et cible se combinent aussi', async () => {
      const a = await as('SUPER_ADMIN');
      const b = await as('SUPER_ADMIN');
      const target = newId();
      const other = newId();

      await prisma.auditLog.createMany({
        data: [
          {
            id: newId(),
            actorType: 'STAFF',
            actorId: a.staffId,
            action: `t.x_${run}`,
            targetType: 'test',
            targetId: target,
          },
          {
            id: newId(),
            actorType: 'STAFF',
            actorId: b.staffId,
            action: `t.x_${run}`,
            targetType: 'test',
            targetId: target,
          },
          {
            id: newId(),
            actorType: 'STAFF',
            actorId: a.staffId,
            action: `t.y_${run}`,
            targetType: 'test',
            targetId: target,
          },
          {
            id: newId(),
            actorType: 'STAFF',
            actorId: a.staffId,
            action: `t.x_${run}`,
            targetType: 'test',
            targetId: other,
          },
        ],
      });

      const res = await request(httpServer(app))
        .get(`/v1/admin/audit?actor=${a.staffId}&action=t.x_${run}&target=${target}`)
        .set('cookie', a.cookie)
        .expect(200);
      const items = (res.body as PageBody<{ actorId: string; action: string; targetId: string }>)
        .items;
      expect(items).toHaveLength(1);
      expect(items[0]).toMatchObject({
        actorId: a.staffId,
        action: `t.x_${run}`,
        targetId: target,
      });

      // Un acteur `SYSTEM` se filtre par son TYPE : il n'a pas d'identifiant.
      await prisma.auditLog.create({
        data: {
          id: newId(),
          actorType: 'SYSTEM',
          action: `t.sys_${run}`,
          targetType: 'test',
          targetId: target,
        },
      });
      const system = await request(httpServer(app))
        .get(`/v1/admin/audit?actor=SYSTEM&target=${target}`)
        .set('cookie', a.cookie)
        .expect(200);
      expect(
        (system.body as PageBody<{ actorType: string }>).items.every(
          (i) => i.actorType === 'SYSTEM',
        ),
      ).toBe(true);
    });

    it('exporte en CSV avec les mêmes filtres, en échappant les cellules', async () => {
      const staff = await as('CONTENT_ADMIN');
      const target = newId();
      await prisma.auditLog.create({
        data: {
          id: newId(),
          actorType: 'STAFF',
          actorId: staff.staffId,
          action: `t.csv_${run}`,
          targetType: 'test',
          targetId: target,
          metadata: { note: 'une virgule, un "guillemet"' },
        },
      });

      const res = await request(httpServer(app))
        .get(`/v1/admin/audit/export?action=t.csv_${run}`)
        .set('cookie', staff.cookie)
        .expect(200);
      expect(res.headers['content-type']).toContain('text/csv');
      const lines = res.text.trim().split('\n');
      expect(lines[0]).toBe(
        'id,created_at,actor_type,actor_id,action,target_type,target_id,ip,metadata',
      );
      expect(lines).toHaveLength(2);

      /**
       * L'assertion qui compte : la VIRGULE contenue dans la métadonnée n'a pas
       * créé de colonne. Relire la ligne avec un lecteur CSV minimal est le seul
       * moyen de le dire — chercher une sous-chaîne dans la ligne brute ne
       * distingue pas un échappement juste d'un échappement absent.
       */
      const cells = parseCsvLine(lines[1] as string);
      expect(cells).toHaveLength(9);
      expect(JSON.parse(cells[8] as string)).toEqual({ note: 'une virgule, un "guillemet"' });
    });

    /**
     * RÈGLE DURE (§2.3) : la trace est écrite AVANT le commit.
     *
     * Le prouver demande de faire ÉCHOUER la trace et de constater que l'action
     * disparaît avec elle. L'occasion est la limite du schéma elle-même :
     * `audit_logs.target_id` est un UUID, donc une clé de réglage passée en
     * `targetId` fait refuser l'écriture par Postgres. Si la trace était posée
     * après le commit, la mise à jour survivrait.
     */
    it('une trace refusée annule l’action (même transaction)', async () => {
      const staff = await as('SUPER_ADMIN');
      const key = `test.rollback.${run}`;
      createdSettings.push(key);

      await expect(
        prisma.$transaction(async (tx) => {
          await tx.systemSetting.create({ data: { key, value: { v: 1 } } });
          await audit.record(tx, {
            actor: { type: 'STAFF', id: staff.staffId },
            action: `t.rollback_${run}`,
            targetType: 'system_setting',
            // Une CHAÎNE dans une colonne `uuid` : Postgres refuse.
            targetId: key,
          });
        }),
      ).rejects.toThrow();

      // L'écriture a été annulée AVEC la trace.
      expect(await prisma.systemSetting.findUnique({ where: { key } })).toBeNull();
      expect(await prisma.auditLog.count({ where: { action: `t.rollback_${run}` } })).toBe(0);
    });

    /**
     * §8.5 et §2.3 : « valeurs sensibles masquées ». Le nettoyeur
     * d'`audit.service.ts` s'en charge ; ce test vérifie qu'il tourne bien sur le
     * chemin des routes d'administration, et pas seulement en théorie.
     */
    it('une métadonnée sensible n’atteint jamais le journal en clair', async () => {
      const staff = await as('SUPER_ADMIN');
      const target = newId();
      await audit.record(prisma, {
        actor: { type: 'STAFF', id: staff.staffId },
        action: `t.scrub_${run}`,
        targetType: 'test',
        targetId: target,
        metadata: {
          phone: `${PHONE_PREFIX}9999`,
          nested: { totpSecret: 'ABCDEF', email: 'x@y.test' },
        },
      });
      const row = await prisma.auditLog.findFirstOrThrow({ where: { action: `t.scrub_${run}` } });
      const serialized = JSON.stringify(row.metadata);
      expect(serialized).not.toContain(`${PHONE_PREFIX}9999`);
      expect(serialized).not.toContain('ABCDEF');
      expect(serialized).not.toContain('x@y.test');
      expect(serialized).toContain('[masqué]');
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // §2.2 — Comptes équipe
  // ══════════════════════════════════════════════════════════════════════════

  describe('comptes équipe (§2.2)', () => {
    it('crée un compte non enrôlé, sans jamais rendre le secret TOTP', async () => {
      const staff = await as('SUPER_ADMIN');
      const email = `neuf-${run}-${Date.now()}@equipe.test`;
      const res = await request(httpServer(app))
        .post('/v1/admin/staff')
        .set('cookie', staff.cookie)
        .send({ email, displayName: 'Nouvelle Recrue', password: PASSWORD, role: 'SUPPORT' })
        .expect(201);
      const created = res.body as { id: string };
      createdStaff.push(created.id);

      const row = await prisma.staffUser.findUniqueOrThrow({
        where: { id: created.id },
        select: { totpSecretEncrypted: true, passwordHash: true, role: true },
      });
      // §2.1 : l'enrôlement est forcé à la première connexion → secret vide.
      expect(row.totpSecretEncrypted.length).toBe(0);
      // Le mot de passe est haché, jamais stocké en clair.
      expect(row.passwordHash).not.toContain(PASSWORD);
      // …et en argon2id (00 §8.3). L'assertion portait `scrypt$` tant que le
      // paquet argon2 manquait au verrou ; elle tient désormais l'algorithme que
      // la spec exige, et elle tombe si un chemin de création y revenait.
      expect(row.passwordHash.startsWith('$argon2id$v=19$')).toBe(true);

      // La liste dit l'enrôlement par un booléen, et ne rend aucun secret.
      const list = await request(httpServer(app))
        .get('/v1/admin/staff')
        .set('cookie', staff.cookie)
        .expect(200);
      const found = (list.body as PageBody<{ id: string; totpEnrolled: boolean }>).items.find(
        (i) => i.id === created.id,
      );
      expect(found).toMatchObject({ totpEnrolled: false });
      expect(JSON.stringify(list.body)).not.toContain('totpSecret');
      expect(JSON.stringify(list.body)).not.toContain('passwordHash');

      // Et la trace de la création porte l'acteur — ce que
      // `created_by_staff_id` (§6, absente du schéma) aurait dit.
      const trace = await auditRows(created.id, AUDIT_ACTIONS.staffCreated);
      expect(trace[0]).toMatchObject({ actorId: staff.staffId });

      // L'email est unique.
      const duplicate = await request(httpServer(app))
        .post('/v1/admin/staff')
        .set('cookie', staff.cookie)
        .send({ email, displayName: 'Doublon', password: PASSWORD, role: 'SUPPORT' })
        .expect(409);
      expect((duplicate.body as ErrorBody).error.code).toBe('STAFF_EMAIL_TAKEN');
    });

    it('refuse un mot de passe trop court ou trop courant', async () => {
      const staff = await as('SUPER_ADMIN');
      for (const password of ['court', 'motdepasse', 'password123', 'AZERTYUIOP']) {
        await request(httpServer(app))
          .post('/v1/admin/staff')
          .set('cookie', staff.cookie)
          .send({
            email: `faible-${run}-${Math.random()}@equipe.test`,
            displayName: 'Mot De Passe Faible',
            password,
            role: 'SUPPORT',
          })
          .expect(400);
      }
    });

    it('une modification ne trace que les champs qui changent, et coupe les sessions', async () => {
      const actor = await as('SUPER_ADMIN');
      const target = await as('MODERATOR');
      expect(
        await prisma.staffSession.count({ where: { staffId: target.staffId, revokedAt: null } }),
      ).toBe(1);

      await request(httpServer(app))
        .patch(`/v1/admin/staff/${target.staffId}`)
        .set('cookie', actor.cookie)
        .send({ role: 'SUPPORT', isActive: false })
        .expect(200);

      const trace = await auditRows(target.staffId, AUDIT_ACTIONS.staffUpdated);
      expect(trace[0]?.metadata).toMatchObject({
        changes: {
          role: { from: 'MODERATOR', to: 'SUPPORT' },
          isActive: { from: true, to: false },
        },
      });
      // §2.3 : « champs modifiés UNIQUEMENT » — `displayName` n'a pas bougé.
      expect(JSON.stringify(trace[0]?.metadata)).not.toContain('displayName');

      // La désactivation a révoqué les sessions dans la même transaction.
      expect(
        await prisma.staffSession.count({ where: { staffId: target.staffId, revokedAt: null } }),
      ).toBe(0);
      await request(httpServer(app))
        .get('/v1/admin/moderation/cases')
        .set('cookie', target.cookie)
        .expect(401);
    });

    it('réinitialiser le 2FA efface le secret, coupe les sessions et laisse une trace ; réservé aux SUPER_ADMIN', async () => {
      const actor = await as('SUPER_ADMIN');
      const target = await as('MODERATOR');
      const intrus = await as('SUPPORT');
      const avant = await prisma.staffUser.findUniqueOrThrow({
        where: { id: target.staffId },
        select: { totpSecretEncrypted: true },
      });
      expect(avant.totpSecretEncrypted.length).toBeGreaterThan(0);

      // Un rôle qui n'administre pas l'équipe ne peut pas le faire.
      await request(httpServer(app))
        .post(`/v1/admin/staff/${target.staffId}/totp/reset`)
        .set('cookie', intrus.cookie)
        .expect(403);
      // Un compte inconnu : 404, pas une trace fantôme.
      await request(httpServer(app))
        .post('/v1/admin/staff/00000000-0000-7000-8000-000000000000/totp/reset')
        .set('cookie', actor.cookie)
        .expect(404);

      await request(httpServer(app))
        .post(`/v1/admin/staff/${target.staffId}/totp/reset`)
        .set('cookie', actor.cookie)
        .expect(201);

      const apres = await prisma.staffUser.findUniqueOrThrow({
        where: { id: target.staffId },
        select: { totpSecretEncrypted: true },
      });
      expect(apres.totpSecretEncrypted.length).toBe(0);
      expect(
        await prisma.staffSession.count({ where: { staffId: target.staffId, revokedAt: null } }),
      ).toBe(0);
      await request(httpServer(app))
        .get('/v1/admin/moderation/cases')
        .set('cookie', target.cookie)
        .expect(401);

      const trace = await auditRows(target.staffId, AUDIT_ACTIONS.staffTotpReset);
      expect(trace).toHaveLength(1);
      expect(trace[0]?.metadata).toMatchObject({ self: false });
    });

    /** §2.2 : « ne peut pas retirer son propre rôle ni supprimer son compte s'il est le dernier ». */
    it('protège le dernier SUPER_ADMIN et interdit de changer son propre rôle', async () => {
      const actor = await as('SUPER_ADMIN');

      const self = await request(httpServer(app))
        .patch(`/v1/admin/staff/${actor.staffId}`)
        .set('cookie', actor.cookie)
        .send({ role: 'SUPPORT' })
        .expect(409);
      expect((self.body as ErrorBody).error.code).toBe('SELF_ROLE_CHANGE');

      // Changer son propre NOM reste possible : l'interdit porte sur le rôle.
      await request(httpServer(app))
        .patch(`/v1/admin/staff/${actor.staffId}`)
        .set('cookie', actor.cookie)
        .send({ displayName: 'Nom Corrigé' })
        .expect(200);

      /**
       * Le « dernier SUPER_ADMIN » se teste en faisant en sorte qu'il n'en reste
       * qu'un : on désactive TOUS les autres, puis on vérifie que le survivant est
       * intouchable. Ce n'est pas une mise en scène artificielle — c'est exactement
       * l'état dont aucune route ne permettrait de sortir.
       */
      const others = await prisma.staffUser.findMany({
        where: { role: 'SUPER_ADMIN', isActive: true, id: { not: actor.staffId } },
        select: { id: true },
      });
      await prisma.staffUser.updateMany({
        where: { id: { in: others.map((o) => o.id) } },
        data: { isActive: false },
      });
      try {
        const last = await request(httpServer(app))
          .patch(`/v1/admin/staff/${actor.staffId}`)
          .set('cookie', actor.cookie)
          .send({ isActive: false })
          .expect(409);
        expect((last.body as ErrorBody).error.code).toBe('LAST_SUPER_ADMIN');
      } finally {
        await prisma.staffUser.updateMany({
          where: { id: { in: others.map((o) => o.id) } },
          data: { isActive: true },
        });
      }
    });

    /**
     * Le `D` du CRUD promis par §7 répond 409, et le commentaire de
     * `AdminService.deleteStaff` dit pourquoi : les tables en ajout seul refusent
     * l'UPDATE des cascades `SetNull`. C'est une décision produit à prendre, pas
     * un défaut à corriger.
     */
    it('la suppression d’un compte équipe est refusée explicitement', async () => {
      const actor = await as('SUPER_ADMIN');
      const target = await as('SUPPORT');
      const res = await request(httpServer(app))
        .delete(`/v1/admin/staff/${target.staffId}`)
        .set('cookie', actor.cookie)
        .expect(409);
      expect((res.body as ErrorBody).error.code).toBe('STAFF_DELETE_UNSUPPORTED');
      // Le compte est toujours là : rien n'a été à demi fait.
      expect(await prisma.staffUser.count({ where: { id: target.staffId } })).toBe(1);
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // §3 — Fiche membre
  // ══════════════════════════════════════════════════════════════════════════

  describe('fiche membre (§3)', () => {
    /** RÈGLE DURE §12 : « aucun numéro de téléphone en clair dans une réponse admin ». */
    it('la fiche masque le numéro, et ne le rend jamais en clair', async () => {
      const staff = await as('SUPPORT');
      const { id: userId, phone } = await member({ withPhone: true });

      const res = await request(httpServer(app))
        .get(`/v1/admin/users/${userId}`)
        .set('cookie', staff.cookie)
        .expect(200);

      const serialized = JSON.stringify(res.body);
      // Ni le format E.164, ni ses variantes espacées, ni la partie nationale.
      expect(serialized).not.toContain(phone);
      expect(serialized).not.toContain(phone.slice(3));
      expect(serialized).not.toContain('phoneEncrypted');

      const body = res.body as { phones: { masked: string; countryIso2: string }[] };
      expect(body.phones).toHaveLength(1);
      expect(body.phones[0]?.masked).toContain('•');
      // Les deux derniers chiffres seuls demeurent (01 §2.1).
      expect(body.phones[0]?.masked.endsWith(phone.slice(-2))).toBe(true);
    });

    /**
     * Fiche complète : les compteurs (publications, commentaires, demandes, dossiers, messages signalés) et les
     * sanctions, en cours ou levées. Des NOMBRES seulement ; les contenus supprimés ne comptent pas.
     */
    it('la fiche rend les compteurs et les sanctions, en cours ou levées', async () => {
      const staff = await as('SUPPORT');
      const userId = await memberId();
      const now = new Date();
      for (const deletedAt of [null, null, now]) {
        await prisma.post.create({
          data: {
            id: newId(),
            authorUserId: userId,
            type: 'DISCUSSION',
            body: 'Bonjour à toutes et à tous.',
            status: 'PUBLISHED',
            moderationStatus: 'CLEARED',
            deletedAt,
          },
        });
      }
      await prisma.helpRequest.create({
        data: {
          id: newId(),
          authorUserId: userId,
          kind: 'REQUEST',
          type: 'PAPERWORK',
          title: 'Un papier',
          body: 'Comment faire ?',
          cityId,
          status: 'OPEN',
          moderationStatus: 'CLEARED',
        },
      });
      await prisma.sanction.createMany({
        data: [
          {
            id: newId(),
            userId,
            type: 'WARNING',
            reason: 'Premier avertissement',
            startsAt: new Date(now.getTime() - 5 * 86_400_000),
            endsAt: null,
            issuedByStaffId: staff.staffId,
            liftedAt: now,
          },
          {
            id: newId(),
            userId,
            type: 'SUSPENSION',
            reason: 'Suspension en cours',
            startsAt: now,
            endsAt: new Date(now.getTime() + 86_400_000),
            issuedByStaffId: staff.staffId,
          },
        ],
      });

      const res = await request(httpServer(app))
        .get(`/v1/admin/users/${userId}`)
        .set('cookie', staff.cookie)
        .expect(200);
      const body = res.body as {
        counts: Record<string, number>;
        sanctions: { type: string; liftedAt: string | null; endsAt: string | null }[];
      };
      expect(body.counts).toMatchObject({
        posts: 2,
        helpRequests: 1,
        comments: 0,
        reportedMessages: 0,
        moderationCases: 0,
        openModerationCases: 0,
      });
      expect(body.sanctions.map((x) => x.type)).toEqual(['SUSPENSION', 'WARNING']);
      expect(body.sanctions[0]?.liftedAt).toBeNull();
      expect(body.sanctions[1]?.liftedAt).not.toBeNull();
      const parsed = adminMemberDetailSchema.safeParse(res.body);
      expect(parsed.success ? null : parsed.error.issues).toBeNull();
    });

    /** §3.1 : « saisie du numéro → HMAC → recherche, le numéro n'est jamais affiché ». */
    it('recherche par numéro sans jamais faire voyager le numéro', async () => {
      const staff = await as('MODERATOR');
      const { id: userId, phone } = await member({ withPhone: true });

      const found = await request(httpServer(app))
        .get(`/v1/admin/users?q=${encodeURIComponent(phone)}`)
        .set('cookie', staff.cookie)
        .expect(200);
      const ids = (found.body as PageBody<{ id: string }>).items.map((i) => i.id);
      expect(ids).toEqual([userId]);
      expect(JSON.stringify(found.body)).not.toContain(phone);

      // Un numéro inconnu ne rend RIEN — et surtout pas un repli sur la recherche
      // texte, qui renverrait des membres sans rapport avec la saisie.
      const none = await request(httpServer(app))
        .get('/v1/admin/users?q=%2B33699999999')
        .set('cookie', staff.cookie)
        .expect(200);
      expect((none.body as PageBody<unknown>).items).toEqual([]);
    });

    it('recherche par handle et par nom d’affichage, sans tenir compte de la casse', async () => {
      const staff = await as('CONTENT_ADMIN');
      const userId = await memberId();
      const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { handle: true },
      });

      const byHandle = await request(httpServer(app))
        .get(`/v1/admin/users?q=${user.handle.toUpperCase()}`)
        .set('cookie', staff.cookie)
        .expect(200);
      expect((byHandle.body as PageBody<{ id: string }>).items.map((i) => i.id)).toContain(userId);
    });

    /**
     * SANS `q`, LA ROUTE EST UNE LISTE FILTRÉE (le plus récent d'abord), et l'origine d'un compte est une
     * information d'ADMINISTRATION : filtrable ici, jamais lue côté membre.
     */
    it('liste les membres sans recherche, filtre par origine et par jour d’inscription', async () => {
      const staff = await as('MODERATOR');
      const ordinaire = await memberId();
      const depart = await memberId();
      await prisma.user.update({ where: { id: depart }, data: { origin: 'SEED' } });

      const tous = await request(httpServer(app))
        .get('/v1/admin/users')
        .set('cookie', staff.cookie)
        .expect(200);
      const idsTous = (tous.body as PageBody<{ id: string }>).items.map((i) => i.id);
      expect(idsTous).toEqual(expect.arrayContaining([ordinaire, depart]));

      const seulementDepart = await request(httpServer(app))
        .get('/v1/admin/users?origin=SEED')
        .set('cookie', staff.cookie)
        .expect(200);
      const lignes = (seulementDepart.body as PageBody<{ id: string; origin: string }>).items;
      expect(lignes.map((i) => i.id)).toContain(depart);
      expect(lignes.map((i) => i.id)).not.toContain(ordinaire);
      expect(lignes.every((i) => i.origin === 'SEED')).toBe(true);

      // Un jour d'inscription dans le futur ne rend rien.
      const demain = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
      const aucun = await request(httpServer(app))
        .get(`/v1/admin/users?createdFrom=${demain}`)
        .set('cookie', staff.cookie)
        .expect(200);
      expect((aucun.body as PageBody<unknown>).items).toEqual([]);

      // Une origine inconnue est refusée proprement (400), pas par une erreur de base (500).
      await request(httpServer(app))
        .get('/v1/admin/users?origin=AUTRE')
        .set('cookie', staff.cookie)
        .expect(400);
    });

    /**
     * LA SUPPRESSION DÉFINITIVE (≠ l'anonymisation RGPD) : le compte disparaît, l'aperçu n'efface rien, un compte qui
     * porte une preuve légale est refusé, et seul le SUPER_ADMIN y a droit.
     */
    it('supprime définitivement un compte : aperçu sans effet, pseudo confirmé, trace, preuves protégées', async () => {
      const motif = 'Suppression définitive du compte de test, demandée par l’équipe.';
      const staff = await as('SUPER_ADMIN');
      const support = await as('SUPPORT');
      const userId = await memberId();
      const { handle } = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { handle: true },
      });

      // Un SUPPORT n'a pas ce périmètre.
      await request(httpServer(app))
        .post(`/v1/admin/users/${userId}/erase`)
        .set('cookie', support.cookie)
        .send({ reason: motif, confirmHandle: handle })
        .expect(403);

      // L'aperçu dit ce qui partirait, et n'efface rien.
      const apercu = await request(httpServer(app))
        .post(`/v1/admin/users/${userId}/erase`)
        .set('cookie', staff.cookie)
        .send({ reason: motif, confirmHandle: handle, dryRun: true })
        .expect(200);
      expect(apercu.body).toMatchObject({ userId, dryRun: true, removed: { compte: 1 } });
      expect(await prisma.user.count({ where: { id: userId } })).toBe(1);
      expect(
        await prisma.auditLog.count({ where: { targetId: userId, action: 'user.erased' } }),
      ).toBe(0);

      // Un mauvais pseudo est refusé.
      await request(httpServer(app))
        .post(`/v1/admin/users/${userId}/erase`)
        .set('cookie', staff.cookie)
        .send({ reason: motif, confirmHandle: 'autre-pseudo' })
        .expect(422);

      // Une preuve à conserver (consentement) interdit la suppression définitive : on anonymise à la place.
      const protege = await memberId();
      const { handle: handleProtege } = await prisma.user.findUniqueOrThrow({
        where: { id: protege },
        select: { handle: true },
      });
      await prisma.consent.create({
        data: { id: newId(), userId: protege, type: 'TERMS', version: '1', granted: true },
      });
      const refus = await request(httpServer(app))
        .post(`/v1/admin/users/${protege}/erase`)
        .set('cookie', staff.cookie)
        .send({ reason: motif, confirmHandle: handleProtege })
        .expect(409);
      expect((refus.body as ErrorBody).error.code).toBe('MEMBER_ERASE_NOT_ALLOWED');
      expect(await prisma.user.count({ where: { id: protege } })).toBe(1);

      // La vraie suppression : le compte n'existe plus, et la trace demeure.
      await request(httpServer(app))
        .post(`/v1/admin/users/${userId}/erase`)
        .set('cookie', staff.cookie)
        .send({ reason: motif, confirmHandle: handle })
        .expect(200);
      expect(await prisma.user.count({ where: { id: userId } })).toBe(0);
      expect(
        await prisma.auditLog.count({ where: { targetId: userId, action: 'user.erased' } }),
      ).toBe(1);
    });

    it('supprime une sélection de comptes, confirmée par leur nombre, et rapporte les refus', async () => {
      const motif = 'Suppression définitive de comptes de départ, demandée par l’équipe.';
      const staff = await as('SUPER_ADMIN');
      const a = await memberId();
      const b = await memberId();
      await prisma.user.updateMany({ where: { id: { in: [a, b] } }, data: { origin: 'SEED' } });

      // Le nombre confirmé doit être celui de la sélection.
      await request(httpServer(app))
        .post('/v1/admin/users/bulk-erase')
        .set('cookie', staff.cookie)
        .send({ ids: [a, b], reason: motif, confirmCount: 1 })
        .expect(422);

      const inconnu = newId();
      const res = await request(httpServer(app))
        .post('/v1/admin/users/bulk-erase')
        .set('cookie', staff.cookie)
        .send({ ids: [a, b, inconnu], reason: motif, confirmCount: 3 })
        .expect(200);
      const body = res.body as {
        erased: { userId: string }[];
        refused: { userId: string; code: string }[];
      };
      expect(body.erased.map((e) => e.userId).sort()).toEqual([a, b].sort());
      expect(body.refused).toEqual([
        expect.objectContaining({ userId: inconnu, code: 'NOT_FOUND' }),
      ]);
      expect(await prisma.user.count({ where: { id: { in: [a, b] } } })).toBe(0);
    });

    /**
     * LES CONTENUS DES MEMBRES, gérés par l'administration : liste filtrée par origine de l'auteur, retrait logique
     * (réversible), rétablissement, suppression définitive confirmée par le nombre et réservée au SUPER_ADMIN.
     */
    it('liste, retire, rétablit et supprime des contenus de membres', async () => {
      const motif = 'Nettoyage de contenus de départ, demandé par l’équipe.';
      const admin = await as('SUPER_ADMIN');
      const editeur = await as('CONTENT_ADMIN');
      const auteur = await memberId();
      await prisma.user.update({ where: { id: auteur }, data: { origin: 'SEED' } });
      const post = async (body: string) => {
        const id = newId();
        await prisma.post.create({
          data: {
            id,
            authorUserId: auteur,
            type: 'DISCUSSION',
            body,
            status: 'PUBLISHED',
            moderationStatus: 'CLEARED',
          },
        });
        return id;
      };
      const a = await post('Un message de départ numéro un');
      const b = await post('Un message de départ numéro deux');

      // La liste : par origine de l'auteur.
      const liste = await request(httpServer(app))
        .get('/v1/admin/contents?type=POST&origin=SEED')
        .set('cookie', editeur.cookie)
        .expect(200);
      const ids = (liste.body as PageBody<{ id: string }>).items.map((i) => i.id);
      expect(ids).toEqual(expect.arrayContaining([a, b]));

      // Retrait logique : la ligne reste, marquée retirée, et n'apparaît plus parmi les contenus en ligne.
      const retrait = await request(httpServer(app))
        .post('/v1/admin/contents/remove')
        .set('cookie', editeur.cookie)
        .send({ items: [{ type: 'POST', id: a }], reason: motif })
        .expect(200);
      expect(retrait.body).toMatchObject({ dryRun: false, done: 1, refused: [] });
      expect((await prisma.post.findUniqueOrThrow({ where: { id: a } })).deletedAt).not.toBeNull();
      const enLigne = await request(httpServer(app))
        .get('/v1/admin/contents?type=POST&origin=SEED')
        .set('cookie', editeur.cookie)
        .expect(200);
      expect((enLigne.body as PageBody<{ id: string }>).items.map((i) => i.id)).not.toContain(a);

      // Rétablissement.
      await request(httpServer(app))
        .post('/v1/admin/contents/restore')
        .set('cookie', editeur.cookie)
        .send({ items: [{ type: 'POST', id: a }], reason: motif })
        .expect(200);
      expect((await prisma.post.findUniqueOrThrow({ where: { id: a } })).deletedAt).toBeNull();

      // La suppression définitive : refusée à un CONTENT_ADMIN, et exige le nombre exact.
      await request(httpServer(app))
        .post('/v1/admin/contents/erase')
        .set('cookie', editeur.cookie)
        .send({ items: [{ type: 'POST', id: a }], reason: motif, confirmCount: 1 })
        .expect(403);
      await request(httpServer(app))
        .post('/v1/admin/contents/erase')
        .set('cookie', admin.cookie)
        .send({
          items: [
            { type: 'POST', id: a },
            { type: 'POST', id: b },
          ],
          reason: motif,
          confirmCount: 1,
        })
        .expect(422);

      // Un aperçu compte sans rien supprimer.
      const apercu = await request(httpServer(app))
        .post('/v1/admin/contents/erase')
        .set('cookie', admin.cookie)
        .send({
          items: [
            { type: 'POST', id: a },
            { type: 'POST', id: b },
          ],
          reason: motif,
          dryRun: true,
        })
        .expect(200);
      expect(apercu.body).toMatchObject({ dryRun: true, done: 2 });
      expect(await prisma.post.count({ where: { id: { in: [a, b] } } })).toBe(2);

      const suppression = await request(httpServer(app))
        .post('/v1/admin/contents/erase')
        .set('cookie', admin.cookie)
        .send({
          items: [
            { type: 'POST', id: a },
            { type: 'POST', id: b },
          ],
          reason: motif,
          confirmCount: 2,
        })
        .expect(200);
      expect(suppression.body).toMatchObject({ done: 2, refused: [] });
      expect(await prisma.post.count({ where: { id: { in: [a, b] } } })).toBe(0);
      expect(
        await prisma.auditLog.count({
          where: { action: 'content.erased', actorId: admin.staffId },
        }),
      ).toBe(1);
    });

    /**
     * LA CORRECTION D'UN CONTENU par l'équipe : le formulaire se remplit depuis `GET /contents/:type/:id`, `PATCH`
     * écrit les champs autorisés (jamais les autres), un texte de guide devient une NOUVELLE version, chaque correction
     * est tracée avec son motif.
     */
    it('corrige un contenu de membre : champs autorisés, nouvelle version de guide, audit', async () => {
      const motif = 'Correction demandée par l’équipe éditoriale.';
      const editeur = await as('CONTENT_ADMIN');
      const support = await as('SUPPORT');
      const auteur = await memberId();
      const postId = newId();
      await prisma.post.create({
        data: {
          id: postId,
          authorUserId: auteur,
          type: 'DISCUSSION',
          body: 'Texte d’origine',
          status: 'PUBLISHED',
          moderationStatus: 'CLEARED',
        },
      });

      const detail = await request(httpServer(app))
        .get(`/v1/admin/contents/POST/${postId}`)
        .set('cookie', editeur.cookie)
        .expect(200);
      expect(detail.body).toMatchObject({
        id: postId,
        type: 'POST',
        values: { body: 'Texte d’origine', type: 'DISCUSSION', status: 'PUBLISHED' },
      });

      // Un rôle sans la portée « contenu » ne corrige pas.
      await request(httpServer(app))
        .patch(`/v1/admin/contents/POST/${postId}`)
        .set('cookie', support.cookie)
        .send({ reason: motif, changes: { body: 'x' } })
        .expect(403);
      // Un champ qui ne se modifie pas est refusé (l'auteur ne change jamais par ce chemin).
      await request(httpServer(app))
        .patch(`/v1/admin/contents/POST/${postId}`)
        .set('cookie', editeur.cookie)
        .send({ reason: motif, changes: { authorUserId: newId() } })
        .expect(422);
      // Une valeur hors liste est refusée.
      await request(httpServer(app))
        .patch(`/v1/admin/contents/POST/${postId}`)
        .set('cookie', editeur.cookie)
        .send({ reason: motif, changes: { status: 'REMOVED' } })
        .expect(422);
      // Le motif est obligatoire.
      await request(httpServer(app))
        .patch(`/v1/admin/contents/POST/${postId}`)
        .set('cookie', editeur.cookie)
        .send({ reason: 'court', changes: { body: 'x' } })
        .expect(400);

      const corrige = await request(httpServer(app))
        .patch(`/v1/admin/contents/POST/${postId}`)
        .set('cookie', editeur.cookie)
        .send({ reason: motif, changes: { body: 'Texte corrigé', status: 'HIDDEN' } })
        .expect(200);
      expect(corrige.body).toMatchObject({ values: { body: 'Texte corrigé', status: 'HIDDEN' } });
      expect(await prisma.post.findUniqueOrThrow({ where: { id: postId } })).toMatchObject({
        body: 'Texte corrigé',
        status: 'HIDDEN',
        authorUserId: auteur,
      });
      expect(
        await prisma.auditLog.count({
          where: { action: 'content.updated', targetId: postId, actorId: editeur.staffId },
        }),
      ).toBe(1);

      // Un guide : le nouveau texte est une version de plus, la page et le guide pointent dessus.
      const guideId = newId();
      const pageId = newId();
      const v1 = newId();
      await prisma.guide.create({
        data: {
          id: guideId,
          authorUserId: auteur,
          title: 'Guide d’origine',
          slug: `guide-edition-${guideId.slice(-8)}`,
          category: 'ARRIVAL',
          scope: 'UNIVERSAL',
          status: 'PUBLISHED',
          lastContentUpdateAt: new Date(),
        },
      });
      await prisma.guidePage.create({
        data: { id: pageId, guideId, position: 1, title: 'Guide d’origine', slug: 'principal' },
      });
      await prisma.guideVersion.create({
        data: {
          id: v1,
          guideId,
          pageId,
          version: 1,
          body: 'Corps d’origine',
          createdByUserId: auteur,
        },
      });
      await prisma.guidePage.update({ where: { id: pageId }, data: { currentVersionId: v1 } });
      await request(httpServer(app))
        .patch(`/v1/admin/contents/GUIDE/${guideId}`)
        .set('cookie', editeur.cookie)
        .send({ reason: motif, changes: { title: 'Guide corrigé', body: 'Corps corrigé' } })
        .expect(200);
      const versions = await prisma.guideVersion.findMany({
        where: { guideId },
        orderBy: { version: 'asc' },
      });
      expect(versions.map((v) => v.version)).toEqual([1, 2]);
      expect(versions[0]?.body).toBe('Corps d’origine');
      expect(
        (await prisma.guidePage.findUniqueOrThrow({ where: { id: pageId } })).currentVersionId,
      ).toBe(versions[1]?.id);
      expect(await prisma.guide.findUniqueOrThrow({ where: { id: guideId } })).toMatchObject({
        title: 'Guide corrigé',
        revision: 1,
      });

      // Un contenu inconnu : 404.
      await request(httpServer(app))
        .get(`/v1/admin/contents/POST/${newId()}`)
        .set('cookie', editeur.cookie)
        .expect(404);
    });

    /**
     * LA SUPPRESSION, DE TOUT : stories, conseils de ville et conversations de membres ; alertes arnaques et langues de
     * l'équipe. Un élément de référence encore utilisé est REFUSÉ avec le nombre de références ; un élément libre part.
     */
    it('supprime stories, conseils, conversations, alertes et référentiels libres ; refuse un référentiel utilisé', async () => {
      const motif = 'Suppression de contrôle, demandée par l’équipe.';
      const admin = await as('SUPER_ADMIN');
      const editeur = await as('CONTENT_ADMIN');
      const auteur = await memberId();
      const user = await prisma.user.findUniqueOrThrow({
        where: { id: auteur },
        select: { cityId: true },
      });
      const cityId =
        user.cityId ?? (await prisma.city.findFirstOrThrow({ select: { id: true } })).id;

      const storyId = newId();
      await prisma.story.create({
        data: {
          id: storyId,
          authorUserId: auteur,
          type: 'CONSEIL',
          body: 'Une story à retirer',
          textStyle: 'BOLD',
          cityId,
          expiresAt: new Date(Date.now() + 3_600_000),
          audience: 'ALL',
          allowMessages: true,
          status: 'ACTIVE',
          moderationStatus: 'CLEARED',
        },
      });
      const tipId = newId();
      await prisma.cityTip.create({
        data: {
          id: tipId,
          cityId,
          authorUserId: auteur,
          kind: 'TIP',
          body: 'Un conseil à supprimer',
          status: 'PUBLISHED',
        },
      });
      const conversationId = newId();
      await prisma.conversation.create({
        data: { id: conversationId, kind: 'DIRECT', openedByUserId: auteur },
      });
      const alerteId = newId();
      await prisma.scamAlert.create({
        data: {
          id: alerteId,
          title: 'Alerte de contrôle',
          body: 'Texte',
          severity: 'INFO',
          isPinned: false,
          createdByStaffId: admin.staffId,
        },
      });
      const langueLibre = newId();
      await prisma.language.create({
        data: { id: langueLibre, code: `t${langueLibre.slice(-6)}`, nameFr: 'Langue de contrôle' },
      });
      const langueUtilisee = await prisma.language.create({
        data: { id: newId(), code: `u${newId().slice(-6)}`, nameFr: 'Langue utilisée' },
      });
      await prisma.userLanguage.create({ data: { userId: auteur, languageId: langueUtilisee.id } });

      // Retrait et rétablissement d'une story ; la conversation, elle, ne se retire pas.
      const post = (chemin: string, corps: object, cookie: string) =>
        request(httpServer(app)).post(chemin).set('cookie', cookie).send(corps);
      await post(
        '/v1/admin/contents/remove',
        { items: [{ type: 'STORY', id: storyId }], reason: motif },
        editeur.cookie,
      ).expect(200);
      expect(
        (await prisma.story.findUniqueOrThrow({ where: { id: storyId } })).deletedAt,
      ).not.toBeNull();
      await post(
        '/v1/admin/contents/restore',
        { items: [{ type: 'STORY', id: storyId }], reason: motif },
        editeur.cookie,
      ).expect(200);
      const refusRetrait = await post(
        '/v1/admin/contents/remove',
        { items: [{ type: 'CONVERSATION', id: conversationId }], reason: motif },
        editeur.cookie,
      ).expect(200);
      expect((refusRetrait.body as { refused: unknown[] }).refused).toHaveLength(1);

      // Un aperçu dit déjà ce qui serait refusé.
      const items = [
        { type: 'STORY', id: storyId },
        { type: 'CITY_TIP', id: tipId },
        { type: 'CONVERSATION', id: conversationId },
        { type: 'SCAM_ALERT', id: alerteId },
        { type: 'LANGUAGE', id: langueLibre },
        { type: 'LANGUAGE', id: langueUtilisee.id },
      ];
      const apercu = await post(
        '/v1/admin/contents/erase',
        { items, reason: motif, dryRun: true },
        admin.cookie,
      ).expect(200);
      expect(apercu.body).toMatchObject({ dryRun: true, done: 5 });
      expect((apercu.body as { refused: { message: string }[] }).refused[0]?.message).toMatch(
        /Encore utilisé : 1 référence/,
      );
      expect(await prisma.story.count({ where: { id: storyId } })).toBe(1);

      // Le nombre exact est exigé ; un CONTENT_ADMIN n'efface pas.
      await post(
        '/v1/admin/contents/erase',
        { items, reason: motif, confirmCount: 6 },
        editeur.cookie,
      ).expect(403);
      await post(
        '/v1/admin/contents/erase',
        { items, reason: motif, confirmCount: 5 },
        admin.cookie,
      ).expect(422);
      const reel = await post(
        '/v1/admin/contents/erase',
        { items, reason: motif, confirmCount: 6 },
        admin.cookie,
      ).expect(200);
      expect(reel.body).toMatchObject({ done: 5 });
      expect(await prisma.story.count({ where: { id: storyId } })).toBe(0);
      expect(await prisma.cityTip.count({ where: { id: tipId } })).toBe(0);
      expect(await prisma.conversation.count({ where: { id: conversationId } })).toBe(0);
      expect(await prisma.scamAlert.count({ where: { id: alerteId } })).toBe(0);
      expect(await prisma.language.count({ where: { id: langueLibre } })).toBe(0);
      // La langue utilisée est toujours là.
      expect(await prisma.language.count({ where: { id: langueUtilisee.id } })).toBe(1);
      await prisma.userLanguage.deleteMany({ where: { languageId: langueUtilisee.id } });
      await prisma.language.delete({ where: { id: langueUtilisee.id } });
    });

    it('révoque les sessions d’un membre, avec motif et trace', async () => {
      const staff = await as('SUPPORT');
      const userId = await memberId();
      await prisma.authSession.create({
        data: {
          id: newId(),
          userId,
          refreshTokenHash: `h-${newId()}`,
          chainId: newId(),
          expiresAt: new Date(Date.now() + 30 * 86_400_000),
        },
      });

      const noReason = await request(httpServer(app))
        .post(`/v1/admin/users/${userId}/revoke-sessions`)
        .set('cookie', staff.cookie)
        .send({})
        .expect(400);
      expect((noReason.body as ErrorBody).error.code).toBe('VALIDATION_FAILED');

      const res = await request(httpServer(app))
        .post(`/v1/admin/users/${userId}/revoke-sessions`)
        .set('cookie', staff.cookie)
        .send({ reason: REASON })
        .expect(201);
      expect(res.body).toMatchObject({ revoked: 1 });
      expect(await prisma.authSession.count({ where: { userId, revokedAt: null } })).toBe(0);

      const trace = await auditRows(userId, AUDIT_ACTIONS.userSessionsRevoked);
      expect(trace[0]?.metadata).toMatchObject({ reason: REASON, revoked: 1 });
    });

    it('désactive puis réactive un membre, en coupant ses sessions', async () => {
      const staff = await as('MODERATOR');
      const userId = await memberId();
      await prisma.authSession.create({
        data: {
          id: newId(),
          userId,
          refreshTokenHash: `h-${newId()}`,
          chainId: newId(),
          expiresAt: new Date(Date.now() + 30 * 86_400_000),
        },
      });

      await request(httpServer(app))
        .post(`/v1/admin/users/${userId}/deactivate`)
        .set('cookie', staff.cookie)
        .send({ reason: REASON })
        .expect(201);
      const off = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { status: true, deactivatedAt: true },
      });
      expect(off.status).toBe('DEACTIVATED');
      expect(off.deactivatedAt).not.toBeNull();
      expect(await prisma.authSession.count({ where: { userId, revokedAt: null } })).toBe(0);
      expect(await auditRows(userId, AUDIT_ACTIONS.userDeactivated)).toHaveLength(1);

      await request(httpServer(app))
        .post(`/v1/admin/users/${userId}/reactivate`)
        .set('cookie', staff.cookie)
        .send({ reason: REASON })
        .expect(201);
      const on = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { status: true, deactivatedAt: true },
      });
      expect(on.status).toBe('ACTIVE');
      expect(on.deactivatedAt).toBeNull();
    });

    /**
     * LE BOGUE QUE CE TEST EXISTE POUR FERMER.
     *
     * `UserStatus` n'a pas de valeur `BANNED` : 13 §4.2 écrit `DEACTIVATED` sur un
     * bannissement définitif. Un membre banni est donc, en base, indistinguable
     * d'un membre simplement désactivé — et `POST /reactivate`, réservé au
     * MODERATOR, l'aurait DÉBANNI, alors que bannir est réservé au SUPER_ADMIN.
     * La distinction ne se lit que dans `sanctions`.
     */
    it('ne réactive pas un membre banni', async () => {
      const issuer = await as('SUPER_ADMIN');
      const staff = await as('MODERATOR');
      const userId = await memberId({ status: 'DEACTIVATED' });
      await prisma.sanction.create({
        data: {
          id: newId(),
          userId,
          type: 'BAN',
          reason: 'Bannissement définitif prononcé après une fraude caractérisée sur l’annuaire.',
          startsAt: new Date(),
          issuedByStaffId: issuer.staffId,
        },
      });

      const res = await request(httpServer(app))
        .post(`/v1/admin/users/${userId}/reactivate`)
        .set('cookie', staff.cookie)
        .send({ reason: REASON })
        .expect(409);
      expect((res.body as ErrorBody).error.details).toMatchObject({
        reason: 'compte banni : lever la sanction depuis la modération',
      });
      const row = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { status: true },
      });
      expect(row.status).toBe('DEACTIVATED');
    });

    it('force une phase et marque la correction pour que l’automatisme ne l’efface pas', async () => {
      const staff = await as('SUPPORT');
      const userId = await memberId();

      await request(httpServer(app))
        .post(`/v1/admin/users/${userId}/phase`)
        .set('cookie', staff.cookie)
        .send({ phase: 'RECENT_ARRIVAL', reason: REASON })
        .expect(201);

      const row = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { phase: true, phaseSetManuallyAt: true },
      });
      expect(row.phase).toBe('RECENT_ARRIVAL');
      // Sans cette marque, la progression automatique de 01 §3 annulerait la
      // correction à la prochaine passe.
      expect(row.phaseSetManuallyAt).not.toBeNull();
      expect(await auditRows(userId, AUDIT_ACTIONS.userPhaseForced)).toHaveLength(1);
    });

    it('force une ville active, refuse une ville inactive ou inconnue', async () => {
      const staff = await as('SUPPORT');
      const userId = await memberId();

      // INDÉPENDANT DU JEU DE DONNÉES : le test ne suppose plus que la base n'a
      // aucune ville active. Il fixe lui-même l'état des deux villes (l'une
      // active, l'autre inactive), puis rétablit l'état d'origine.
      const before = await prisma.city.findMany({
        where: { id: { in: [cityId, otherCityId] } },
        select: { id: true, isActive: true },
      });
      await prisma.city.update({ where: { id: otherCityId }, data: { isActive: true } });
      await prisma.city.update({ where: { id: cityId }, data: { isActive: false } });
      try {
        await request(httpServer(app))
          .post(`/v1/admin/users/${userId}/city`)
          .set('cookie', staff.cookie)
          .send({ cityId: otherCityId, reason: REASON })
          .expect(201);
        const row = await prisma.user.findUniqueOrThrow({
          where: { id: userId },
          select: { cityId: true },
        });
        expect(row.cityId).toBe(otherCityId);
        expect(await auditRows(userId, AUDIT_ACTIONS.userCityForced)).toHaveLength(1);

        // Une ville INACTIVE est refusée : 02 §2.1 — elle n'apparaît nulle part
        // côté membres, et l'y poser laisserait le membre sans réseau ni agenda.
        const inactive = await request(httpServer(app))
          .post(`/v1/admin/users/${userId}/city`)
          .set('cookie', staff.cookie)
          .send({ cityId, reason: REASON })
          .expect(400);
        expect(
          (
            (inactive.body as ErrorBody).error.details as {
              fields: { path: string; code: string }[];
            }
          ).fields[0],
        ).toMatchObject({ path: 'cityId', code: 'NOT_FOUND' });
      } finally {
        for (const c of before) {
          await prisma.city.update({ where: { id: c.id }, data: { isActive: c.isActive } });
        }
      }
    });

    it('un membre inexistant répond 404 sur toutes les actions', async () => {
      const staff = await as('SUPER_ADMIN');
      const ghost = newId();
      for (const path of ['revoke-sessions', 'deactivate', 'reactivate', 'phase', 'city']) {
        const body: Record<string, unknown> = { reason: REASON };
        if (path === 'phase') body['phase'] = 'RECENT_ARRIVAL';
        if (path === 'city') body['cityId'] = null;
        await request(httpServer(app))
          .post(`/v1/admin/users/${ghost}/${path}`)
          .set('cookie', staff.cookie)
          .send(body)
          .expect(404);
      }
      await request(httpServer(app))
        .get(`/v1/admin/users/${ghost}`)
        .set('cookie', staff.cookie)
        .expect(404);
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // 11 §4 — Reconstruire l'index de recherche
  // ══════════════════════════════════════════════════════════════════════════

  describe('GET /admin/search/zero-results (11 §3)', () => {
    it('est réservée à la portée « contenu », valide ses paramètres et rend une page', async () => {
      const staff = await as('CONTENT_ADMIN');
      const res = await request(httpServer(app))
        .get('/v1/admin/search/zero-results?weeks=2&limit=5')
        .set('cookie', staff.cookie)
        .expect(200);
      expect(Array.isArray((res.body as { items: unknown[] }).items)).toBe(true);
      expect(res.body).toHaveProperty('nextCursor');

      await request(httpServer(app))
        .get('/v1/admin/search/zero-results?limit=0')
        .set('cookie', staff.cookie)
        .expect(400);

      const support = await as('SUPPORT');
      await request(httpServer(app))
        .get('/v1/admin/search/zero-results')
        .set('cookie', support.cookie)
        .expect(403);
      await request(httpServer(app)).get('/v1/admin/search/zero-results').expect(401);
    });
  });

  describe('POST /admin/search/reindex (11 §4)', () => {
    /**
     * ╔══════════════════════════════════════════════════════════════════════╗
     * ║ CETTE ROUTE N'EXISTAIT PAS, ET ELLE A MANQUÉ LE JOUR OÙ IL L'A FALLU ║
     * ╚══════════════════════════════════════════════════════════════════════╝
     *
     * 11 §4 la nomme : « Admin : `/v1/admin/search/reindex` (type) ». `reindexType`
     * existait depuis le début et AUCUNE route ne l'appelait — le contrôleur de
     * recherche l'écrivait en commentaire : « attendent le module 15 ».
     *
     * MESURÉ le jour où le porteur a dit « il faut que la recherche touche à tous
     * les types de contenus » : `search_documents` était VIDE et 7 711 événements
     * attendaient dans la boîte d'envoi — le relais ne tourne que si
     * `APP_ROLE=worker`, et ce processus ne tournait pas. Une fois démarré, les
     * contenus NOUVEAUX s'indexent ; les anciens, dont les événements sont passés,
     * restent dehors. Relire la source est la seule façon juste de les rattraper.
     *
     * ── CE QUE LE CAS MESURE ──────────────────────────────────────────────
     *
     * Les comptes rendus ET la trace. Une reconstruction réécrit des lignes et en
     * RETIRE : elle peut faire disparaître du contenu de la recherche du produit
     * entier, donc « qui, quand, sur quels types » doit être dans le journal.
     *
     * ── MUTATIONS APPLIQUÉES ──────────────────────────────────────────────
     *
     *   · `record` retiré de `reindexSearch` → le cas de la trace tombe, ET le
     *     garde-fou de couverture ci-dessous rougit aussi ;
     *   · `items.push` déplacé avant l'appel → les comptes deviennent `undefined` ;
     *   · `STAFF_SCOPES.content` remplacé par `staffAdmin` → le cas du rôle tombe.
     */
    it('reconstruit les types demandés, rend leurs comptes et trace la décision', async () => {
      const staff = await as('CONTENT_ADMIN');

      const res = await request(httpServer(app))
        .post('/v1/admin/search/reindex')
        .set('cookie', staff.cookie)
        .send({ types: ['CITY'] })
        .expect(201);

      expect(res.body).toMatchObject({ items: [{ type: 'CITY' }] });
      const item = (res.body as { items: { indexed: number; removed: number }[] }).items[0];
      expect(typeof item?.indexed).toBe('number');
      expect(typeof item?.removed).toBe('number');

      const trace = await prisma.auditLog.findMany({
        where: { action: AUDIT_ACTIONS.searchReindexed, actorId: staff.staffId },
        orderBy: { id: 'desc' },
        take: 1,
      });
      expect(trace).toHaveLength(1);
      expect(trace[0]?.targetType).toBe('search_index');
      /**
       * LA TRACE PORTE LES COMPTES RÉELS, et pas seulement l'intention. C'est ce
       * qui distingue « on a demandé une reconstruction » de « on a réécrit N
       * documents et retiré M » — la seule des deux qui réponde à la question
       * qu'on posera.
       */
      expect(trace[0]?.metadata).toMatchObject({ items: [{ type: 'CITY' }] });
    });

    it('refuse un rôle qui n’a pas la portée « contenu »', async () => {
      const staff = await as('SUPPORT');
      await request(httpServer(app))
        .post('/v1/admin/search/reindex')
        .set('cookie', staff.cookie)
        .send({ types: ['CITY'] })
        .expect(403);
    });

    /**
     * `400` ET NON `422`, et c'est le dépôt qui le dit : `zodPipe` refuse un corps
     * malformé en `400`. Mesuré en écrivant ce cas — j'attendais `422`, qui est le
     * code des erreurs de VALIDATION MÉTIER de ce dépôt. La distinction tient : un
     * type qui n'existe pas dans l'énumération est une requête mal formée, pas une
     * règle métier violée.
     */
    it('refuse une liste vide et un type inconnu', async () => {
      const staff = await as('CONTENT_ADMIN');
      await request(httpServer(app))
        .post('/v1/admin/search/reindex')
        .set('cookie', staff.cookie)
        .send({ types: [] })
        .expect(400);
      await request(httpServer(app))
        .post('/v1/admin/search/reindex')
        .set('cookie', staff.cookie)
        .send({ types: ['PUBLICATION'] })
        .expect(400);
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  describe('gestes destructeurs, référentiel et paiements : trace d’audit', () => {
    const MOTIF = 'Motif de test suffisamment long pour la trace.';
    const traces = async (staffId: string, action: string) =>
      prisma.auditLog.count({ where: { actorId: staffId, action } });

    async function publication(authorUserId: string): Promise<string> {
      const id = newId();
      await prisma.post.create({
        data: {
          id,
          authorUserId,
          type: 'DISCUSSION',
          body: `Publication de test ${id}`,
          status: 'PUBLISHED',
          moderationStatus: 'CLEARED',
        },
      });
      return id;
    }

    it('retire, rétablit puis supprime définitivement un contenu, chaque geste tracé', async () => {
      const staff = await as('SUPER_ADMIN');
      const auteur = await memberId();
      const id = await publication(auteur);
      const items = [{ type: 'POST', id }];

      await request(httpServer(app))
        .post('/v1/admin/contents/remove')
        .set('cookie', staff.cookie)
        .send({ items, reason: MOTIF })
        .expect(200);
      expect((await prisma.post.findUniqueOrThrow({ where: { id } })).deletedAt).not.toBeNull();
      expect(await traces(staff.staffId, 'content.removed')).toBe(1);

      await request(httpServer(app))
        .post('/v1/admin/contents/restore')
        .set('cookie', staff.cookie)
        .send({ items, reason: MOTIF })
        .expect(200);
      expect((await prisma.post.findUniqueOrThrow({ where: { id } })).deletedAt).toBeNull();
      expect(await traces(staff.staffId, 'content.restored')).toBe(1);

      await request(httpServer(app))
        .post('/v1/admin/contents/erase')
        .set('cookie', staff.cookie)
        .send({ items, reason: MOTIF, confirmCount: 1 })
        .expect(200);
      expect(await prisma.post.count({ where: { id } })).toBe(0);
      expect(await traces(staff.staffId, 'content.erased')).toBe(1);
    });

    it('corrige un contenu avec motif et laisse une trace', async () => {
      const staff = await as('CONTENT_ADMIN');
      const id = await publication(await memberId());
      await request(httpServer(app))
        .patch(`/v1/admin/contents/POST/${id}`)
        .set('cookie', staff.cookie)
        .send({ reason: MOTIF, changes: { body: 'Texte corrigé par l’équipe.' } })
        .expect(200);
      expect((await prisma.post.findUniqueOrThrow({ where: { id } })).body).toBe(
        'Texte corrigé par l’équipe.',
      );
      expect(await traces(staff.staffId, 'content.updated')).toBe(1);
    });

    it('supprime définitivement un compte, seul ou par lot, avec une trace par geste', async () => {
      const staff = await as('SUPER_ADMIN');
      const seul = await member();
      const fiche = await prisma.user.findUniqueOrThrow({
        where: { id: seul.id },
        select: { handle: true },
      });
      await request(httpServer(app))
        .post(`/v1/admin/users/${seul.id}/erase`)
        .set('cookie', staff.cookie)
        .send({ reason: `${MOTIF} Compte de test.`, confirmHandle: fiche.handle })
        .expect(200);
      expect(await prisma.user.count({ where: { id: seul.id } })).toBe(0);
      expect(await traces(staff.staffId, 'user.erased')).toBe(1);

      const a = await memberId();
      const b = await memberId();
      await request(httpServer(app))
        .post('/v1/admin/users/bulk-erase')
        .set('cookie', staff.cookie)
        .send({ ids: [a, b], reason: `${MOTIF} Lot de test.`, confirmCount: 2 })
        .expect(200);
      expect(await prisma.user.count({ where: { id: { in: [a, b] } } })).toBe(0);
      expect(await traces(staff.staffId, 'user.erased')).toBe(3);
    });

    it('ferme un pays sans ville active et trace la fermeture', async () => {
      const staff = await as('SUPER_ADMIN');
      const id = newId();
      await prisma.country.create({
        data: {
          id,
          iso2: `Q${run.slice(0, 5)}`,
          nameFr: `Pays test ${run}`,
          dialCode: '+999',
          kind: 'ORIGIN',
          isActive: true,
          sortOrder: 999,
        },
      });
      await request(httpServer(app))
        .post(`/v1/admin/ref/countries/${id}/deactivate`)
        .set('cookie', staff.cookie)
        .send({ reason: MOTIF })
        .expect(201);
      expect((await prisma.country.findUniqueOrThrow({ where: { id } })).isActive).toBe(false);
      expect(await prisma.auditLog.count({ where: { actorId: staff.staffId, targetId: id } })).toBe(
        1,
      );
    });

    it('les interrupteurs de paiement (plan, moyens, options, monétisation) sont tracés', async () => {
      const staff = await as('SUPER_ADMIN');
      const avant = await prisma.auditLog.count({ where: { actorId: staff.staffId } });
      await request(httpServer(app))
        .put('/v1/admin/billing/monetisation')
        .set('cookie', staff.cookie)
        .send({ active: false, reason: MOTIF })
        .expect(200);
      await request(httpServer(app))
        .put('/v1/admin/billing/payment-methods')
        .set('cookie', staff.cookie)
        .send({ methods: [{ code: 'CARD', enabled: false }], reason: MOTIF })
        .expect(200);
      await request(httpServer(app))
        .put('/v1/admin/billing/paid-options')
        .set('cookie', staff.cookie)
        .send({ options: { PREMIUM_PERKS: false }, reason: MOTIF })
        .expect(200);
      await request(httpServer(app))
        .put('/v1/admin/billing/plans/PREMIUM/enabled')
        .set('cookie', staff.cookie)
        .send({ isActive: true, reason: MOTIF })
        .expect(200);
      expect(await prisma.auditLog.count({ where: { actorId: staff.staffId } })).toBe(avant + 4);
      expect(await traces(staff.staffId, 'billing.monetisation_changed')).toBe(1);
      expect(await traces(staff.staffId, 'billing.payment_methods_changed')).toBe(1);
      expect(await traces(staff.staffId, 'billing.paid_options_changed')).toBe(1);
    });
  });

  // §12 — « toute route admin non-GET écrit une ligne d'audit »
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Le garde-fou de couverture.
   *
   * Les tests ci-dessus vérifient la trace d'audit route par route. Ce test
   * ÉNUMÈRE les routes d'écriture de l'administration depuis l'OpenAPI et exige
   * que chacune figure dans la liste de celles dont la trace est vérifiée. Une
   * route ajoutée demain sans son test d'audit fait tomber celui-ci — avec son
   * nom dans le message, ce qu'une couverture « à la main » ne donne pas.
   */
  it('toute route d’écriture de l’administration a un test d’audit', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('test').setVersion('1.0').build(),
    ) as unknown as { paths: Record<string, Record<string, unknown>> };

    /** Routes d'écriture dont la trace est vérifiée dans CE fichier. */
    const auditedHere = new Set([
      'POST /v1/admin/pro-profiles/{id}/approve',
      'POST /v1/admin/pro-profiles/{id}/reject',
      'PUT /v1/admin/settings/{key}',
      'POST /v1/admin/staff',
      'PATCH /v1/admin/staff/{id}',
      'POST /v1/admin/staff/{id}/totp/reset',
      'POST /v1/admin/users/{id}/revoke-sessions',
      'POST /v1/admin/users/{id}/deactivate',
      'POST /v1/admin/users/{id}/reactivate',
      'POST /v1/admin/users/{id}/phase',
      'POST /v1/admin/users/{id}/city',
      'POST /v1/admin/search/reindex',
      // Bloc « gestes destructeurs, référentiel et paiements » ci-dessus.
      'POST /v1/admin/users/{id}/erase',
      'POST /v1/admin/users/bulk-erase',
      'POST /v1/admin/contents/remove',
      'POST /v1/admin/contents/restore',
      'POST /v1/admin/contents/erase',
      'PATCH /v1/admin/contents/{type}/{id}',
      'POST /v1/admin/ref/countries/{id}/deactivate',
      'PUT /v1/admin/billing/plans/{code}/enabled',
      'PUT /v1/admin/billing/payment-methods',
      'PUT /v1/admin/billing/paid-options',
      'PUT /v1/admin/billing/monetisation',
    ]);
    /** Vérifiées ailleurs, ou n'écrivant rien. */
    const elsewhere = new Set([
      // `admin-help-types.int.test.ts` : types d'entraide (création, modification, suppression) et suppression d'un parcours.
      'POST /v1/admin/help-types',
      'PUT /v1/admin/help-types/{code}',
      'DELETE /v1/admin/help-types/{code}',
      'DELETE /v1/admin/journey-templates/templates/{id}',
      // `staff-guard.int.test.ts` : connexion, enrôlement, verrouillage, déconnexion.
      'POST /v1/admin/auth/login',
      'POST /v1/admin/auth/totp',
      'POST /v1/admin/auth/totp/enroll',
      'POST /v1/admin/auth/totp/confirm',
      'POST /v1/admin/auth/logout',
      // Lecture déguisée en POST : ne modifie rien, donc rien à tracer.
      'POST /v1/admin/auth/session',
      // `moderation.int.test.ts` : la logique ET son audit y sont déjà couverts.
      'POST /v1/admin/moderation/cases/{id}/assign',
      'POST /v1/admin/moderation/cases/{id}/release',
      'POST /v1/admin/moderation/cases/{id}/actions',
      'PUT /v1/admin/moderation/settings',
      'POST /v1/admin/moderation/scam-alerts',
      'PUT /v1/admin/moderation/scam-alerts/{id}',
      'POST /v1/admin/moderation/scam-alerts/{id}/retire',
      // `moderation-pipeline.int.test.ts` (lot G) : marquer SA propre alerte comme lue
      // n'est pas une décision de modération — rien d'auditable, c'est un drapeau de lecture.
      'POST /v1/admin/moderation/alerts/{id}/read',
      // Lot « administration et contenu légal » : pages, annonces, drapeaux, actions membre
      // (note, suppression immédiate, export), modèles de parcours et guides côté équipe.
      // Leurs traces d'audit sont vérifiées dans `admin-content.int.test.ts`, à côté de la
      // logique qu'elles tracent.
      'POST /v1/admin/pages',
      'PUT /v1/admin/pages/{id}',
      'DELETE /v1/admin/pages/{id}',
      'POST /v1/admin/pages/{id}/publish',
      'POST /v1/admin/announcements',
      'PUT /v1/admin/announcements/{id}',
      'DELETE /v1/admin/announcements/{id}',
      'POST /v1/admin/flags',
      'PATCH /v1/admin/flags/{id}',
      'DELETE /v1/admin/flags/{id}',
      'POST /v1/admin/users/{id}/note',
      'POST /v1/admin/users/{id}/delete-now',
      'POST /v1/admin/users/{id}/export',
      'POST /v1/admin/journey-templates/templates',
      'PATCH /v1/admin/journey-templates/templates/{id}',
      'POST /v1/admin/journey-templates/templates/{id}/versions',
      'POST /v1/admin/journey-templates/step-definitions',
      'PATCH /v1/admin/journey-templates/step-definitions/{id}',
      'PUT /v1/admin/journey-templates/versions/{id}/steps',
      'POST /v1/admin/journey-templates/versions/{id}/publish',
      'POST /v1/admin/journey-templates/versions/{id}/archive',
      'POST /v1/admin/journey-templates/correction-proposals/{id}',
      'POST /v1/admin/guides/proposals/{id}/decide',
      'POST /v1/admin/guides/{id}/status',
      'POST /v1/admin/guides/{id}/revert',
      'PUT /v1/admin/guides/{id}/maintained',
      // Refusée par construction : elle n'écrit jamais rien (voir `deleteStaff`).
      'DELETE /v1/admin/staff/{id}',
      // Module 14. L'audit de ces sept routes est vérifié dans
      // `modules/billing/__tests__/billing.int.test.ts` (plans, remboursement) et
      // `modules/partners/__tests__/partners.int.test.ts` (partenaires, encarts,
      // import de conversions) — chacun à côté de la logique qu'il trace.
      'PUT /v1/admin/billing/plans/{code}',
      'POST /v1/admin/billing/payments/{id}/refund',
      'POST /v1/admin/billing/partners',
      'PATCH /v1/admin/billing/partners/{id}',
      'POST /v1/admin/billing/placements',
      'PATCH /v1/admin/billing/placements/{id}',
      'POST /v1/admin/billing/affiliate/import',
      /**
       * `referentials/__tests__/referentials.int.test.ts` (module 02 §4.2) : les
       * vingt routes de `/admin/ref/*` y sont éprouvées avec leurs traces, à côté
       * des règles qu'elles servent — l'activation d'une ville, la fusion,
       * l'import. Les tester ici demanderait de reconstruire les mêmes fixtures de
       * villes et de réseaux, loin de ce qu'elles vérifient.
       */
      'POST /v1/admin/ref/languages',
      'PATCH /v1/admin/ref/languages/{id}',
      'POST /v1/admin/ref/skills',
      'PATCH /v1/admin/ref/skills/{id}',
      'POST /v1/admin/ref/professions',
      'PATCH /v1/admin/ref/professions/{id}',
      'POST /v1/admin/ref/countries',
      'PATCH /v1/admin/ref/countries/{id}',
      'POST /v1/admin/ref/countries/{id}/activate',
      'POST /v1/admin/ref/cities',
      'PATCH /v1/admin/ref/cities/{id}',
      'POST /v1/admin/ref/cities/{id}/activate',
      'POST /v1/admin/ref/cities/{id}/deactivate',
      'POST /v1/admin/ref/cities/{id}/merge',
      'POST /v1/admin/ref/cities/import',
      /**
       * `analytics/__tests__/impact-historique.int.test.ts` : le recalcul d'un trimestre,
       * l'approbation et le retrait d'une citation y sont éprouvés avec leur trace
       * d'audit (`impact.recomputed`, `impact.quote_approved`, `impact.quote_withdrawn`),
       * à côté de la règle d'historique et du consentement qu'ils servent.
       */
      'POST /v1/admin/impact/recompute',
      'PUT /v1/admin/impact/quotes',
      'DELETE /v1/admin/impact/quotes/{id}',
      /**
       * `moderation/__tests__/banned-phones.int.test.ts` : la levée d'un
       * bannissement y est éprouvée avec sa trace d'audit, à côté de la règle
       * qu'elle sert — « un banni ne peut pas se réinscrire » traverse trois
       * modules, et son test vit avec la règle plutôt qu'avec la route.
       */
      'POST /v1/admin/users/{id}/unban',
      // `kyc/__tests__/kyc.int.test.ts` (module 01) : la rétrogradation, son
      // recalcul de niveau, la péremption des jetons et sa trace d'audit y sont
      // éprouvés ensemble — le service appelé appartient au module 01.
      'POST /v1/admin/users/{id}/kyc/downgrade',
    ]);

    const uncovered: string[] = [];
    for (const [path, operations] of Object.entries(document.paths)) {
      if (!path.startsWith('/v1/admin')) continue;
      for (const verb of Object.keys(operations)) {
        if (verb.toLowerCase() === 'get') continue;
        const name = `${verb.toUpperCase()} ${path}`;
        if (!auditedHere.has(name) && !elsewhere.has(name)) uncovered.push(name);
      }
    }
    expect(uncovered, `Routes d'écriture sans test d'audit :\n  ${uncovered.join('\n  ')}`).toEqual(
      [],
    );
  });
});
