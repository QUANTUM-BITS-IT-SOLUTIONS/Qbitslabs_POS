import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { UnitKind } from '@prisma/client';

export class CreateUnitDto {
  @ApiProperty({ example: 'pcs' })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({ example: 'Pieces' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ enum: UnitKind })
  @IsEnum(UnitKind)
  kind: UnitKind;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isBase?: boolean;
}

export class UpdateUnitDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ApiPropertyOptional({ enum: UnitKind })
  @IsOptional()
  @IsEnum(UnitKind)
  kind?: UnitKind;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isBase?: boolean;
}
