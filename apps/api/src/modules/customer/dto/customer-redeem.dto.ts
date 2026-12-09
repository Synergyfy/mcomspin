import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CustomerRedeemDto {
  @ApiProperty({ description: 'Customer reward wallet entry to redeem.' })
  @IsString()
  rewardId: string;
}
