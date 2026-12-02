import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';
import { LedgerEntryType } from '@prisma/client';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export class CustomerLedgerQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by customer' })
  @IsOptional()
  @IsUUID()
  customerId?: string;
}

export class CreateCustomerLedgerEntryDto {
  @ApiProperty()
  @IsUUID()
  customerId: string;

  @ApiProperty({
    enum: LedgerEntryType,
    description: 'credit = owes more, payment = balance reduced',
  })
  @IsEnum(LedgerEntryType)
  type: LedgerEntryType;

  @ApiProperty({ minimum: 0.01 })
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Related entity id (sale id, payment id, ...)' })
  @IsOptional()
  @IsString()
  referenceId?: string;
}
