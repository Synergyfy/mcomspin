import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { GameStatus, GameType } from '@prisma/client';

export class GameBoxDto {
  @ApiProperty({ description: 'Zero-based display order of the box.' })
  @IsInt()
  @Min(0)
  order: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  label?: string;

  @ApiProperty({ description: 'Relative weight used for the server-side probability.' })
  @IsInt()
  @Min(0)
  weight: number;

  @ApiProperty({ enum: ['Admin', 'Business'] })
  @IsIn(['Admin', 'Business'])
  rewardSource: 'Admin' | 'Business';

  @ApiPropertyOptional({ description: 'Optional library reward for Admin boxes; omit it when the box awards nothing.' })
  @IsOptional()
  @IsUUID()
  rewardId?: string;

  @ApiPropertyOptional({ description: 'Business that supplies the reward when rewardSource is Business.' })
  @IsOptional()
  @IsUUID()
  businessId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class GameLocationRuleDto {
  @ApiProperty({ enum: ['All', 'Cities'] })
  @IsIn(['All', 'Cities'])
  scope: 'All' | 'Cities';

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  cities?: string[];
}

export class CreateGameDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiPropertyOptional({ description: 'URL slug. Generated from the name when omitted.' })
  @IsOptional()
  @IsString()
  slug?: string;

  @ApiProperty({ enum: GameType })
  @IsEnum(GameType)
  type: GameType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: ['Platform', 'Business'] })
  @IsIn(['Platform', 'Business'])
  ledBy: 'Platform' | 'Business';

  @ApiPropertyOptional({ enum: ['All', 'Specific'], default: 'All' })
  @IsOptional()
  @IsIn(['All', 'Specific'])
  businessTargetScope?: 'All' | 'Specific';

  @ApiPropertyOptional({ description: 'Required when businessTargetScope is Specific.' })
  @IsOptional()
  @IsUUID()
  targetBusinessId?: string;

  @ApiProperty({ enum: ['sequential', 'random'] })
  @IsIn(['sequential', 'random'])
  fallMode: 'sequential' | 'random';

  @ApiPropertyOptional({ enum: GameStatus })
  @IsOptional()
  @IsEnum(GameStatus)
  status?: GameStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  endAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  rules?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  visualConfig?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ type: [GameBoxDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GameBoxDto)
  boxes: GameBoxDto[];

  @ApiPropertyOptional({ type: GameLocationRuleDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => GameLocationRuleDto)
  locationRule?: GameLocationRuleDto;
}
