import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export class SettingQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Exact key match' })
  @IsOptional()
  @IsString()
  key?: string;

  @ApiPropertyOptional({ enum: ['global', 'store', 'terminal'], default: 'global' })
  @IsOptional()
  @IsIn(['global', 'store', 'terminal'])
  scope?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  scopeId?: string;
}

export class UpdateSettingDto {
  @ApiProperty({
    description: 'Any JSON value (e.g. receipt.config, hardware.printer stored as objects)',
  })
  @IsOptional()
  value?: Prisma.InputJsonValue;

  @ApiPropertyOptional({ enum: ['global', 'store', 'terminal'], default: 'global' })
  @IsOptional()
  @IsIn(['global', 'store', 'terminal'])
  scope?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  scopeId?: string;
}
