import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export class SyncEventQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ['true', 'false'], description: 'Filter by processed state' })
  @IsOptional()
  @IsIn(['true', 'false'])
  processed?: 'true' | 'false';

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  storeId?: string;
}

export class CreateSyncEventDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  storeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  terminalId?: string;

  @ApiProperty({ example: 'sale' })
  @IsString()
  @IsNotEmpty()
  entityType: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  entityId: string;

  @ApiProperty({ example: 'create', enum: ['create', 'update', 'delete', 'upsert'] })
  @IsString()
  @IsNotEmpty()
  operation: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  payload?: Prisma.InputJsonValue;
}
