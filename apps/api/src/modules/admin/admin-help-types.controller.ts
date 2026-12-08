import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  STAFF_SCOPES,
  adminHelpTypeCreateSchema,
  adminHelpTypeUpdateSchema,
  helpTypeSchema,
} from '@app/shared';
import type { z } from 'zod';
import { RequiresStaffRole } from '../../common/staff-role.decorator';
import { Staff, type StaffUser } from '../../common/staff.guard';
import { zodPipe } from '../../common/zod.pipe';
import { AdminHelpTypesService } from './admin-help-types.service';

/** `/v1/admin/help-types` — les types d'entraide définis par l'équipe. */
@ApiTags('admin')
@Controller('admin/help-types')
export class AdminHelpTypesController {
  constructor(private readonly types: AdminHelpTypesService) {}

  @Get()
  @RequiresStaffRole(...STAFF_SCOPES.dashboard)
  @ApiOperation({ summary: 'Tous les types d’entraide, actifs ou non' })
  list() {
    return this.types.list();
  }

  @Post()
  @RequiresStaffRole(...STAFF_SCOPES.content)
  @ApiOperation({ summary: 'Crée un type d’entraide' })
  create(
    @Staff() staff: StaffUser,
    @Body(zodPipe(adminHelpTypeCreateSchema)) body: z.infer<typeof adminHelpTypeCreateSchema>,
  ) {
    return this.types.create(staff, body);
  }

  @Put(':code')
  @RequiresStaffRole(...STAFF_SCOPES.content)
  @ApiOperation({ summary: 'Modifie libellé, ordre, visibilité ou correspondances' })
  update(
    @Staff() staff: StaffUser,
    @Param('code', zodPipe(helpTypeSchema)) code: string,
    @Body(zodPipe(adminHelpTypeUpdateSchema)) body: z.infer<typeof adminHelpTypeUpdateSchema>,
  ) {
    return this.types.update(staff, code, body);
  }

  @Delete(':code')
  @RequiresStaffRole(...STAFF_SCOPES.content)
  @ApiOperation({ summary: 'Supprime un type inutilisé' })
  remove(@Staff() staff: StaffUser, @Param('code', zodPipe(helpTypeSchema)) code: string) {
    return this.types.remove(staff, code);
  }
}
