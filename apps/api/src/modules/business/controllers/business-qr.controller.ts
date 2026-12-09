import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { BusinessOwnerGuard } from '../guards/business-owner.guard';
import { BusinessQrService } from '../services/business-qr.service';

@ApiTags('Business - QR')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, BusinessOwnerGuard)
@Controller('business/qr')
export class BusinessQrController {
  constructor(private readonly service: BusinessQrService) {}
  @Get() @ApiOperation({ summary: 'List QR codes for business' }) list(@Req() req: any) { return this.service.list(req.businessId); }
  @Post() @ApiOperation({ summary: 'Create campaign QR code' }) create(@Req() req: any, @Body() body: { campaignId?: string; label?: string }) { return this.service.create(req.businessId, body); }
}
