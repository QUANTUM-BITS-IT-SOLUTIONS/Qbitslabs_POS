import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsNumber, IsOptional, IsUUID, Min } from 'class-validator';

export class CashQueryDto {
  @ApiPropertyOptional({ description: 'Day as YYYY-MM-DD (defaults to today)' })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({ description: 'Defaults to req.user.storeId when absent' })
  @IsOptional()
  @IsUUID()
  storeId?: string;
}

export class SetOpeningCashDto {
  @ApiProperty({ description: 'Day as YYYY-MM-DD' })
  @IsDateString()
  date: string;

  @ApiProperty({ minimum: 0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amount: number;
}

export class CloseDayDto {
  @ApiProperty({ description: 'Day as YYYY-MM-DD' })
  @IsDateString()
  date: string;

  @ApiProperty({ minimum: 0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  actualCash: number;
}
