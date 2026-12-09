import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { Roles } from '../../../common/decorators/roles.decorator';
import { Role } from '../../../common/constants/roles.constant';
import { SuperAdminGuard } from '../guards/super-admin.guard';
import { AdminAgentsService } from '../services/admin-agents.service';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';

@ApiTags('Admin - Agents')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, SuperAdminGuard)
@Roles(Role.SuperAdmin)
@Controller('admin/agents')
export class AdminAgentsController {
  constructor(private readonly service: AdminAgentsService) {}

  @Get() @ApiOperation({ summary: 'List account managers/agents' })
  list() { return this.service.list(); }

  @Get('assignments') @ApiOperation({ summary: 'List assignments' })
  assignments(@Query('agentId') agentId?: string) { return this.service.assignments(agentId); }

  @Post(':agentId/assign-business/:businessId') @ApiOperation({ summary: 'Assign business to agent' })
  assign(@Param('agentId') agentId: string, @Param('businessId') businessId: string, @CurrentUser('id') adminId: string) {
    return this.service.assignBusiness(agentId, businessId, adminId);
  }
}
