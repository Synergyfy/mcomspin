import { PartialType } from '@nestjs/swagger';
import { IsObject, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { CreateGameDto } from './create-game.dto';

export class UpdateGameDto extends PartialType(CreateGameDto) {
  @ApiPropertyOptional({ description: 'Legacy advanced physics/visual configuration.' })
  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;
}
