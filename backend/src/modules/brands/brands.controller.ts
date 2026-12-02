import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BrandsService } from './brands.service';
import { BrandQueryDto, CreateBrandDto, UpdateBrandDto } from './dto/brand.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';

@ApiTags('brands')
@ApiBearerAuth()
@Controller('brands')
export class BrandsController {
  constructor(private readonly brands: BrandsService) {}

  @Get()
  @RequirePermissions('catalogue:read')
  @ApiOperation({ summary: 'List brands (paged, optional name search)' })
  list(@Query() query: BrandQueryDto) {
    return this.brands.list(query);
  }

  @Get(':id')
  @RequirePermissions('catalogue:read')
  @ApiOperation({ summary: 'Brand detail with product preview' })
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.brands.getById(id);
  }

  @Post()
  @RequirePermissions('catalogue:write')
  @ApiOperation({ summary: 'Create brand' })
  create(@Body() dto: CreateBrandDto) {
    return this.brands.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('catalogue:write')
  @ApiOperation({ summary: 'Update brand' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateBrandDto) {
    return this.brands.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions('catalogue:write')
  @ApiOperation({ summary: 'Delete brand (blocked when products exist)' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.brands.remove(id);
  }
}
