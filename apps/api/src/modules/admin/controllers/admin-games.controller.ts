import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { GameStatus } from '@prisma/client';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { Roles } from '../../../common/decorators/roles.decorator';
import { Role } from '../../../common/constants/roles.constant';
import { SuperAdminGuard } from '../guards/super-admin.guard';
import { AdminGamesService } from '../services/admin-games.service';
import { CreateGameDto } from '../dto/create-game.dto';
import { UpdateGameDto } from '../dto/update-game.dto';

@ApiTags('Admin - Games')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, SuperAdminGuard)
@Roles(Role.SuperAdmin)
@Controller('admin/games')
export class AdminGamesController {
  constructor(private readonly adminGamesService: AdminGamesService) {}

  @Get()
  @ApiOperation({ summary: 'List all games with reward boxes and location rules' })
  findAll(
    @Query()
    query: { search?: string; status?: string; ledBy?: string; type?: string },
  ) {
    return this.adminGamesService.findAll(query);
  }

  @Get('locations/cities')
  @ApiOperation({ summary: 'List eligible cities from Central Hub location data' })
  getCities() {
    return this.adminGamesService.getCities();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single game with configuration' })
  findOne(@Param('id') id: string) {
    return this.adminGamesService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a platform-led or business-led game' })
  create(@Body() dto: CreateGameDto) {
    return this.adminGamesService.create(dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a game configuration' })
  update(@Param('id') id: string, @Body() dto: UpdateGameDto) {
    return this.adminGamesService.update(id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Change game status (Draft, Active, Paused, Inactive)' })
  updateStatus(
    @Param('id') id: string,
    @Body('status') status: GameStatus,
  ) {
    return this.adminGamesService.updateStatus(id, status);
  }
}
