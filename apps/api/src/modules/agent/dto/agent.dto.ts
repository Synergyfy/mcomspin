import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, IsEnum } from 'class-validator';

export class CreateSupportTaskDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() businessId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() campaignId?: string;
  @ApiProperty() @IsString() title!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() type?: string;
}

export class SubmitTaskDto {
  @ApiPropertyOptional() @IsOptional() @IsString() content?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() assetUrl?: string;
}

export class ReviewTaskDto {
  @ApiProperty() @IsEnum(['approved', 'revision_requested']) status!: 'approved' | 'revision_requested';
  @ApiPropertyOptional() @IsOptional() @IsString() reviewNotes?: string;
}
