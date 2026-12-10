import { Controller, Get, Param, Query, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { PublicService } from './public.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

@ApiTags('Public')
@Public()
@Controller()
export class PublicController {
  constructor(
    private readonly publicService: PublicService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  @Get('boroughs')
  @ApiOperation({ summary: 'List all boroughs' })
  getBoroughs() {
    return this.publicService.getBoroughs();
  }

  @Get('boroughs/:id')
  @ApiOperation({ summary: 'Get borough detail' })
  getBorough(@Param('id') id: string) {
    return this.publicService.getBorough(id);
  }

  @Get('high-streets')
  @ApiOperation({ summary: 'List high streets' })
  @ApiQuery({ name: 'boroughId', required: false })
  getHighStreets(@Query('boroughId') boroughId?: string) {
    return this.publicService.getHighStreets(boroughId);
  }

  @Get('high-streets/:id')
  @ApiOperation({ summary: 'Get high street detail' })
  getHighStreet(@Param('id') id: string) {
    return this.publicService.getHighStreet(id);
  }

  @Get('businesses')
  @ApiOperation({ summary: 'List businesses' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'boroughId', required: false })
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  getBusinesses(
    @Query('search') search?: string,
    @Query('boroughId') boroughId?: string,
    @Query('category') category?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.publicService.getBusinesses({ search, boroughId, category, page, limit });
  }

  @Get('businesses/:id')
  @ApiOperation({ summary: 'Get business detail' })
  getBusiness(@Param('id') id: string) {
    return this.publicService.getBusiness(id);
  }

  @Get('promotions')
  @ApiOperation({ summary: 'List promotions' })
  @ApiQuery({ name: 'type', required: false })
  @ApiQuery({ name: 'boroughId', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  getPromotions(
    @Query('type') type?: string,
    @Query('boroughId') boroughId?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.publicService.getPromotions({ type, boroughId, page, limit });
  }

  @Get('promotions/nearby')
  @ApiOperation({ summary: 'Get promotions near coordinates' })
  @ApiQuery({ name: 'latitude', required: true })
  @ApiQuery({ name: 'longitude', required: true })
  @ApiQuery({ name: 'radius', required: false })
  getPromotionsNearby(
    @Query('latitude') latitude: number,
    @Query('longitude') longitude: number,
    @Query('radius') radius?: number,
  ) {
    return this.publicService.getPromotionsNearby(Number(latitude), Number(longitude), radius ? Number(radius) : undefined);
  }

  @Get('events')
  @ApiOperation({ summary: 'List events' })
  @ApiQuery({ name: 'type', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  getEvents(
    @Query('type') type?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.publicService.getEvents({ type, page, limit });
  }

  @Get('events/:id')
  @ApiOperation({ summary: 'Get event detail' })
  getEvent(@Param('id') id: string) {
    return this.publicService.getEvent(id);
  }

  @Get('events/nearby')
  @ApiOperation({ summary: 'Get events near coordinates' })
  @ApiQuery({ name: 'latitude', required: true })
  @ApiQuery({ name: 'longitude', required: true })
  @ApiQuery({ name: 'radius', required: false })
  getEventsNearby(
    @Query('latitude') latitude: number,
    @Query('longitude') longitude: number,
    @Query('radius') radius?: number,
  ) {
    return this.publicService.getEventsNearby(Number(latitude), Number(longitude), radius ? Number(radius) : undefined);
  }

  @Get('rewards')
  @ApiOperation({ summary: 'List rewards' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  getRewards(@Query('page') page?: number, @Query('limit') limit?: number) {
    return this.publicService.getRewards({ page, limit });
  }

  @Get('games/leaderboard')
  @ApiOperation({ summary: 'Get game leaderboard' })
  @ApiQuery({ name: 'limit', required: false })
  getLeaderboard(@Query('limit') limit?: number) {
    return this.publicService.getLeaderboard(limit);
  }

  @Get('games')
  @ApiOperation({ summary: 'List active player-facing games' })
  getActiveGames() {
    return this.publicService.getActiveGames();
  }

  @Get('games/by-slug/:slug')
  @ApiOperation({ summary: 'Get safe player-facing game details by slug' })
  getGameBySlug(@Param('slug') slug: string, @Query('businessId') businessId?: string) {
    return this.publicService.getGameBySlug(slug, businessId);
  }

  @Get('play/:code')
  @ApiOperation({ summary: 'Resolve QR/play code to business attribution' })
  getPlayContext(@Param('code') code: string, @Req() req: any) {
    return this.publicService.getPlayContext(code, this.getOptionalUserId(req));
  }

  private getOptionalUserId(req: any): string | undefined {
    const token = req.cookies?.accessToken || req.headers?.authorization?.replace('Bearer ', '');
    if (!token) return undefined;
    try {
      const payload = this.jwtService.verify(token, {
        secret: this.configService.get('JWT_SECRET', 'dev-secret'),
      });
      return payload.sub;
    } catch {
      return undefined;
    }
  }
}
