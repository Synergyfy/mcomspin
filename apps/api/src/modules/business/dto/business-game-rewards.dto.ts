import { Type } from 'class-transformer';
import { IsArray, IsUUID, ValidateNested } from 'class-validator';

class BusinessGameRewardAssignmentDto {
  @IsUUID()
  gameBoxId: string;

  @IsUUID()
  rewardId: string;
}

export class BusinessGameRewardsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BusinessGameRewardAssignmentDto)
  rewards: BusinessGameRewardAssignmentDto[];
}
