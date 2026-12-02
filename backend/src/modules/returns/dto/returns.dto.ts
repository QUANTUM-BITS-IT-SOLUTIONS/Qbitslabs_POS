import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaymentMethod } from '@prisma/client';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export class ReturnsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() saleId?: string;
}

export class ReturnItemDto {
  @ApiProperty() @IsUUID() saleItemId: string;
  @ApiProperty() @Type(() => Number) @IsNumber() @Min(0.0001) quantity: number;
}

export class CreateReturnDto {
  @ApiProperty() @IsUUID() saleId: string;
  @ApiProperty({ type: [ReturnItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReturnItemDto)
  items: ReturnItemDto[];
  @ApiPropertyOptional() @IsOptional() @IsString() reason?: string;
  @ApiProperty({ enum: PaymentMethod })
  @IsIn(Object.values(PaymentMethod))
  refundMethod: PaymentMethod;
}
