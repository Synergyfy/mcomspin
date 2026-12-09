import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { Roles } from '../../../common/decorators/roles.decorator';
import { Role } from '../../../common/constants/roles.constant';
import { SuperAdminGuard } from '../guards/super-admin.guard';
import { AdminTasksService } from '../services/admin-tasks.service';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';

@ApiTags('Admin - Tasks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, SuperAdminGuard)
@Roles(Role.SuperAdmin)
@Controller('admin/tasks')
export class AdminTasksController {
  constructor(private readonly service: AdminTasksService) {}

  @Get() @ApiOperation({ summary: 'List support tasks' })
  list(@Query('status') status?: string, @Query('agentId') agentId?: string, @Query('businessId') businessId?: string) {
    return this.service.list({ status, agentId, businessId });
  }

  @Post() @ApiOperation({ summary: 'Create task' })
  create(@Body() dto: any, @CurrentUser('id') adminId: string) { return this.service.create(dto, adminId); }

  @Patch(':id/assign') @ApiOperation({ summary: 'Assign task to agent' })
  assign(@Param('id') id: string, @Body() body: { assignedToId: string }) { return this.service.assign(id, body.assignedToId); }

  @Patch(':id/submissions/:submissionId/review') @ApiOperation({ summary: 'Review a submission' })
  review(@Param('id') id: string, @Param('submissionId') submissionId: string, @Body() body: { status: 'approved'|'revision_requested'; reviewNotes?: string }, @CurrentUser('id') adminId: string) {
    return this.service.reviewSubmission(id, submissionId, body.status, body.reviewNotes, adminId);
  }
}
