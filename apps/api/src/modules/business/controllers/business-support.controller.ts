import { Body, Controller, Get, Param, Post, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { BusinessOwnerGuard } from '../guards/business-owner.guard';
import { BusinessSupportService } from '../services/business-support.service';

@ApiTags('Business - Support')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, BusinessOwnerGuard)
@Controller('business/support')
export class BusinessSupportController {
  constructor(private readonly service: BusinessSupportService) {}

  @Get('tasks')
  @ApiOperation({ summary: 'List support requests for my business' })
  list(@Req() req: any) { return this.service.list(req.businessId); }

  @Post('tasks')
  @ApiOperation({ summary: 'Create a support request' })
  create(@Req() req: any, @Body() body: any) { return this.service.create(req.businessId, req.user.id, body); }

  @Post('tasks/:id/approve')
  @ApiOperation({ summary: 'Approve submitted work' })
  approve(@Req() req: any, @Param('id') id: string) { return this.service.approve(req.businessId, req.user.id, id); }
}
