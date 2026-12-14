import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { newId } from '@app/db';
import { STAFF_IDLE_MINUTES, STAFF_SESSION_COOKIE } from '@app/shared';
import { AppModule } from '../../../app.module';
import { CryptoService } from '../../../common/crypto.service';
import { ApiErrorFilter } from '../../../common/error.filter';
import { PrismaService } from '../../../common/prisma.service';
import { hashStaffPassword } from '../staff-password';
import { generateTotpSecret } from '../totp';

/**
 * Les types d'entraide côté équipe (`/v1/admin/help-types`) — création, MODIFICATION, suppression.
 *
 * Le porteur : « La modification des types d'entraide au niveau de l'administration ne marche pas. » Le test rejoue ce
 * que l'écran envoie : un `PUT /help-types/:code` dont le corps est le type entier moins son code.
 */
function httpServer(app: INestApplication): Server {
  return app.getHttpServer() as Server;
}

describe('types d’entraide — administration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let crypto: CryptoService;
  const run = Math.random().toString(36).slice(2, 7).toUpperCase();
  const code = `TEST_${run}`;
  let staffId = '';
  let cookie = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    app.setGlobalPrefix('v1');
    app.useGlobalFilters(new ApiErrorFilter());
    app.use(cookieParser());
    await app.init();
    prisma = app.get(PrismaService);
    crypto = app.get(CryptoService);

    staffId = newId();
    await prisma.staffUser.create({
      data: {
        id: staffId,
        email: `types-${run.toLowerCase()}@equipe.test`,
        displayName: 'Équipe contenu',
        passwordHash: await hashStaffPassword('un-mot-de-passe-equipe-suffisamment-long'),
        totpSecretEncrypted: crypto.encryptContent(generateTotpSecret()),
        role: 'CONTENT_ADMIN',
        isActive: true,
      },
    });
    const token = `t-${run}-${newId()}`;
    await prisma.staffSession.create({
      data: {
        id: newId(),
        staffId,
        tokenHash: crypto.hashToken(token),
        expiresAt: new Date(Date.now() + STAFF_IDLE_MINUTES * 60_000),
      },
    });
    cookie = `${STAFF_SESSION_COOKIE}=${token}`;
  });

  afterAll(async () => {
    await prisma.helpTypeDef.deleteMany({ where: { code } });
    await prisma.staffSession.deleteMany({ where: { staffId } });
    try {
      await prisma.staffUser.delete({ where: { id: staffId } });
    } catch {
      /* Le compte a agi : sa trace d'audit le rend indélébile. */
    }
    await app?.close();
  });

  it('crée, modifie (corps complet comme l’écran l’envoie) puis supprime un type', async () => {
    const cree = await request(httpServer(app))
      .post('/v1/admin/help-types')
      .set('cookie', cookie)
      .send({
        code,
        label: 'Test',
        active: true,
        requestable: true,
        profileSelectable: true,
        matches: [code],
        sortOrder: 100,
      });
    expect(cree.status, JSON.stringify(cree.body)).toBe(201);

    const lu = (cree.body as { items: { code: string; label: string }[] }).items.find(
      (t) => t.code === code,
    );
    expect(lu?.label).toBe('Test');

    // Ce que `types-entraide.tsx` envoie : le type entier, sans son code.
    const modifie = await request(httpServer(app))
      .put(`/v1/admin/help-types/${code}`)
      .set('cookie', cookie)
      .send({
        label: 'Test modifié',
        sortOrder: 55,
        active: false,
        requestable: true,
        profileSelectable: false,
        matches: [code],
      });
    expect(modifie.status, JSON.stringify(modifie.body)).toBe(200);
    const apres = (
      modifie.body as {
        items: {
          code: string;
          label: string;
          active: boolean;
          sortOrder: number;
          profileSelectable: boolean;
        }[];
      }
    ).items.find((t) => t.code === code);
    expect(apres).toMatchObject({
      label: 'Test modifié',
      active: false,
      sortOrder: 55,
      profileSelectable: false,
    });

    const supprime = await request(httpServer(app))
      .delete(`/v1/admin/help-types/${code}`)
      .set('cookie', cookie);
    expect(supprime.status, JSON.stringify(supprime.body)).toBe(200);

    // RÈGLE DURE 00 §7.4 : chaque écriture d'équipe laisse une ligne d'audit, avec le code lisible dans les métadonnées.
    const actions = await prisma.auditLog.findMany({
      where: { actorId: staffId, action: { startsWith: 'help_type.' } },
      select: { action: true, metadata: true },
    });
    expect(actions.map((a) => a.action).sort()).toEqual([
      'help_type.created',
      'help_type.deleted',
      'help_type.updated',
    ]);
    expect(JSON.stringify(actions[0]?.metadata)).toContain(code);
  });

  it('supprime un parcours sans membre, et en garde la trace', async () => {
    const codeParcours = `TEST_${run}_P`;
    const cree = await request(httpServer(app))
      .post('/v1/admin/journey-templates/templates')
      .set('cookie', cookie)
      .send({ code: codeParcours, nameFr: 'Parcours jetable', targetPhase: 'PRE_DEPARTURE' });
    expect(cree.status, JSON.stringify(cree.body)).toBe(201);
    const id = (cree.body as { id: string }).id;

    const supprime = await request(httpServer(app))
      .delete(`/v1/admin/journey-templates/templates/${id}`)
      .set('cookie', cookie);
    expect(supprime.status, JSON.stringify(supprime.body)).toBe(200);
    expect(await prisma.journeyTemplate.findUnique({ where: { id } })).toBeNull();

    const audit = await prisma.auditLog.findMany({
      where: { targetId: id, action: 'template.deleted' },
    });
    expect(audit).toHaveLength(1);

    const absent = await request(httpServer(app))
      .delete(`/v1/admin/journey-templates/templates/${id}`)
      .set('cookie', cookie);
    expect(absent.status).toBe(404);
  });
});
