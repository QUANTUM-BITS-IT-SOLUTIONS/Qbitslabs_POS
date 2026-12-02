import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';
import { LedgerEntryType } from '@prisma/client';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export class SupplierLedgerQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by supplier' })
  @IsOptional()
  @IsUUID()
  supplierId?: string;
}

export class CreateSupplierLedgerEntryDto {
  @ApiProperty()
  @IsUUID()
  supplierId: string;

  @ApiProperty({
    enum: LedgerEntryType,
    description: 'credit = store owes more, payment = balance reduced',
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

  @ApiPropertyOptional({ description: 'Related entity id (purchase invoice id, ...)' })
  @IsOptional()
  @IsString()
  referenceId?: string;
}
