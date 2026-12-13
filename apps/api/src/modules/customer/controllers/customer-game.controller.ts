import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { CustomerGameService } from '../services/customer-game.service';
import { CustomerGuard } from '../guards/customer.guard';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { CustomerGameStartDto } from '../dto/customer-game-start.dto';
import { CustomerGameDropDto } from '../dto/customer-game-drop.dto';
import { CustomerGameClaimDto } from '../dto/customer-game-claim.dto';
import { CustomerGameCtaClickDto } from '../dto/customer-game-cta-click.dto';

@ApiTags('Customer - Game')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, CustomerGuard)
@Controller('customer/games')
export class CustomerGameController {
  constructor(private readonly customerGameService: CustomerGameService) {}

  @Get('eligibility')
  @ApiOperation({ summary: 'Check customer eligibility to play' })
  @ApiQuery({ name: 'gameId', required: false })
  checkEligibility(
    @CurrentUser('id') customerId: string,
    @Query('gameId') gameId?: string,
    @Query('businessId') businessId?: string,
  ) {
    return this.customerGameService.checkEligibility(customerId, gameId, businessId);
  }

  @Post('business-link-interaction')
  @ApiOperation({ summary: 'Record a customer opening a Business game link' })
  recordBusinessGameLinkInteraction(
    @CurrentUser('id') customerId: string,
    @Body('gameId') gameId: string,
    @Body('businessId') businessId: string,
  ) {
    return this.customerGameService.recordBusinessGameLinkInteraction(customerId, gameId, businessId);
  }

  @Post('play')
  @ApiOperation({ summary: 'Initiate a new game session' })
  startGame(@CurrentUser('id') customerId: string, @Body() dto: CustomerGameStartDto) {
    return this.customerGameService.startGame(customerId, dto);
  }

  @Post('drop')
  @ApiOperation({ summary: 'Process ball drop result' })
  processDrop(@CurrentUser('id') customerId: string, @Body() dto: CustomerGameDropDto) {
    return this.customerGameService.processDrop(customerId, dto);
  }

  @Post('cta-click')
  @ApiOperation({ summary: 'Record a click on the reward CTA for a completed game' })
  trackCtaClick(@CurrentUser('id') customerId: string, @Body() dto: CustomerGameCtaClickDto) {
    return this.customerGameService.trackRewardCtaClick(customerId, dto.sessionId);
  }

  @Post('claim')
  @ApiOperation({ summary: 'Claim reward from a winning session' })
  claimReward(@CurrentUser('id') customerId: string, @Body() dto: CustomerGameClaimDto) {
    return this.customerGameService.claimReward(customerId, dto);
  }
}
