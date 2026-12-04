import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { ProductStatus, StockMovementType, TransferStatus } from '@prisma/client';

export class InventoryQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() categoryId?: string;
  @ApiPropertyOptional({ enum: ProductStatus })
  @IsOptional()
  @IsIn(Object.values(ProductStatus))
  status?: ProductStatus;
  @ApiPropertyOptional() @IsOptional() @IsUUID() storeId?: string;
}

export class LedgerQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() productId?: string;
  @ApiPropertyOptional({ enum: StockMovementType })
  @IsOptional()
  @IsIn(Object.values(StockMovementType))
  type?: StockMovementType;
  @ApiPropertyOptional() @IsOptional() @IsUUID() storeId?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() from?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() to?: string;
}

export class AdjustmentDto {
  @ApiProperty() @IsUUID() productId: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() storeId?: string;
  @ApiProperty({ description: 'Signed quantity delta in base unit' })
  @Type(() => Number)
  @IsNumber()
  quantity: number;
  @ApiProperty() @IsString() @IsNotEmpty() reason: string;
}

export class TransferItemDto {
  @ApiProperty() @IsUUID() productId: string;
  @ApiProperty() @Type(() => Number) @IsNumber() @Min(0.0001) quantity: number;
}

export class CreateTransferDto {
  @ApiProperty() @IsUUID() fromStoreId: string;
  @ApiProperty() @IsUUID() toStoreId: string;
  @ApiProperty({ type: [TransferItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => TransferItemDto)
  items: TransferItemDto[];
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}

export class TransfersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: TransferStatus })
  @IsOptional()
  @IsIn(Object.values(TransferStatus))
  status?: TransferStatus;
  @ApiPropertyOptional({ description: 'Match transfers from or to this store' })
  @IsOptional()
  @IsUUID()
  storeId?: string;
}

export class StockCountQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() storeId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
}

export class StockCountItemDto {
  @ApiProperty() @IsUUID() productId: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) countedQty?: number;
}

export class CreateStockCountDto {
  @ApiProperty() @IsUUID() storeId: string;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
  @ApiPropertyOptional({ type: [StockCountItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StockCountItemDto)
  items?: StockCountItemDto[];
}

export class UpdateStockCountItemDto {
  @ApiProperty() @IsUUID() productId: string;
  @ApiProperty() @Type(() => Number) @IsNumber() @Min(0) countedQty: number;
}

export class CompleteStockCountDto {
  @ApiProperty({ type: [UpdateStockCountItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => UpdateStockCountItemDto)
  items: UpdateStockCountItemDto[];
}

export class DamagedExpiredDto {
  @ApiProperty() @IsUUID() productId: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() storeId?: string;
  @ApiProperty({ description: 'Quantity to write off (positive)' })
  @Type(() => Number)
  @IsNumber()
  @Min(0.0001)
  quantity: number;
  @ApiProperty({ enum: ['damaged', 'expired'] })
  @IsIn(['damaged', 'expired'])
  type: 'damaged' | 'expired';
  @ApiProperty() @IsString() @IsNotEmpty() reason: string;
}

export class SupplierReturnDto {
  @ApiProperty() @IsUUID() productId: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() storeId?: string;
  @ApiProperty() @Type(() => Number) @IsNumber() @Min(0.0001) quantity: number;
  @ApiProperty() @IsUUID() supplierId: string;
  @ApiProperty() @IsString() @IsNotEmpty() reason: string;
}
