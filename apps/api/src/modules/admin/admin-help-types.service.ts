import { Injectable } from '@nestjs/common';
import type { Prisma } from '@app/db';
import type { AdminHelpTypeCreate, AdminHelpTypeUpdate } from '@app/shared';
import { ApiError } from '../../common/api-error';
import { AuditService } from '../../common/audit.service';
import { PrismaService } from '../../common/prisma.service';
import type { StaffUser } from '../../common/staff.guard';
import { HelpService } from '../help/help.service';

/**
 * Types d'entraide définis par les admins (table `help_types`).
 *
 * Un type utilisé par des demandes ou des profils n'est jamais supprimé : on le
 * désactive, pour que les anciennes demandes gardent un libellé lisible.
 */
@Injectable()
export class AdminHelpTypesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly help: HelpService,
  ) {}

  list() {
    return this.help.listTypes(true);
  }

  async create(staff: StaffUser, body: AdminHelpTypeCreate) {
    if ((await this.prisma.helpTypeDef.findUnique({ where: { code: body.code } })) !== null) {
      throw ApiError.validation([{ path: 'code', code: 'ALREADY_EXISTS', message: 'Ce code existe déjà.' }]);
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.helpTypeDef.create({ data: body });
      await this.record(tx, staff, 'help_type.created', body.code, { ...body });
    });
    return this.help.listTypes(true);
  }

  async update(staff: StaffUser, code: string, body: AdminHelpTypeUpdate) {
    if ((await this.prisma.helpTypeDef.findUnique({ where: { code } })) === null) throw ApiError.notFound();
    await this.prisma.$transaction(async (tx) => {
      await tx.helpTypeDef.update({ where: { code }, data: body as Prisma.HelpTypeDefUpdateInput });
      await this.record(tx, staff, 'help_type.updated', code, { ...body });
    });
    return this.help.listTypes(true);
  }

  async remove(staff: StaffUser, code: string) {
    if ((await this.prisma.helpTypeDef.findUnique({ where: { code } })) === null) throw ApiError.notFound();
    const [requests, profiles] = await Promise.all([
      this.prisma.helpRequest.count({ where: { type: code } }),
      this.prisma.userProfile.count({ where: { helpTypes: { has: code } } }),
    ]);
    if (requests + profiles > 0) {
      throw ApiError.validation([
        { path: 'code', code: 'IN_USE', message: 'Type utilisé : désactivez-le plutôt que de le supprimer.' },
      ]);
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.helpTypeDef.delete({ where: { code } });
      await this.record(tx, staff, 'help_type.deleted', code, {});
    });
    return this.help.listTypes(true);
  }

  private async record(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    staff: StaffUser,
    action: string,
    targetId: string,
    metadata: Record<string, unknown>,
  ) {
    await this.audit.record(tx, {
      actor: { type: 'STAFF', id: staff.staffId },
      action,
      targetType: 'help_type',
      targetId,
      metadata: metadata as never,
      ...(staff.ip === null ? {} : { ip: staff.ip }),
    });
  }
}
