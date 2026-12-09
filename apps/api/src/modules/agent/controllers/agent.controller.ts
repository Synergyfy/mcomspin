import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AgentGuard } from '../guards/agent.guard';
import { AgentService } from '../services/agent.service';
import { CreateSupportTaskDto, SubmitTaskDto } from '../dto/agent.dto';

@ApiTags('Agent')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, AgentGuard)
@Controller('agent')
export class AgentController {
  constructor(private readonly agentService: AgentService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Agent dashboard overview' })
  dashboard(@CurrentUser('id') agentId: string) { return this.agentService.dashboard(agentId); }

  @Get('businesses')
  @ApiOperation({ summary: 'Assigned businesses' })
  businesses(@CurrentUser('id') agentId: string) { return this.agentService.myBusinesses(agentId); }

  @Get('tasks')
  @ApiOperation({ summary: 'Assigned tasks' })
  tasks(@CurrentUser('id') agentId: string, @Query('status') status?: string) { return this.agentService.myTasks(agentId, status); }

  @Post('tasks')
  @ApiOperation({ summary: 'Create a support task/log for assigned business' })
  createTask(@CurrentUser('id') agentId: string, @Body() dto: CreateSupportTaskDto) { return this.agentService.createBusinessRequest(agentId, dto); }

  @Post('tasks/:id/accept')
  @ApiOperation({ summary: 'Accept a task' })
  accept(@CurrentUser('id') agentId: string, @Param('id') id: string) { return this.agentService.acceptTask(agentId, id); }

  @Post('tasks/:id/submit')
  @ApiOperation({ summary: 'Submit task work' })
  submit(@CurrentUser('id') agentId: string, @Param('id') id: string, @Body() dto: SubmitTaskDto) { return this.agentService.submitTask(agentId, id, dto); }
}
