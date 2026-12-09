import { Controller, Get, Post, Body, Req, UseGuards, Patch, Param, Put } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { BusinessOwnerGuard } from '../guards/business-owner.guard';
import { BusinessGamificationService } from '../services/business-gamification.service';
import { BusinessGameRewardsDto } from '../dto/business-game-rewards.dto';

@ApiTags('Business - Gamification')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, BusinessOwnerGuard)
@Controller('dashboard/sales')
export class BusinessGamificationController {
  constructor(private readonly gamificationService: BusinessGamificationService) {}

  @Get('gamification')
  @ApiOperation({ summary: 'List eligible platform games and business participation status' })
  getGames(@Req() req: any) {
    return this.gamificationService.getGames(req.businessId);
  }

  @Put('gamification/:gameId/rewards')
  @ApiOperation({ summary: 'Assign business rewards to game boxes' })
  saveRewards(@Req() req: any, @Param('gameId') gameId: string, @Body() dto: BusinessGameRewardsDto) {
    return this.gamificationService.saveRewards(req.businessId, gameId, dto.rewards);
  }

  @Patch('gamification/:gameId/status')
  @ApiOperation({ summary: 'Activate or deactivate business participation in a game' })
  updateParticipationStatus(
    @Req() req: any,
    @Param('gameId') gameId: string,
    @Body('status') status: 'Active' | 'Inactive',
  ) {
    return this.gamificationService.updateParticipationStatus(req.businessId, gameId, status);
  }

  @Post('gamification')
  @ApiOperation({ summary: 'Game creation is restricted to platform administrators' })
  createGame() {
    return this.gamificationService.createGame();
  }
}
