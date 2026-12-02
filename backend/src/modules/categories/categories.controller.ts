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
import { CategoriesService } from './categories.service';
import { CategoryQueryDto, CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';

@ApiTags('categories')
@ApiBearerAuth()
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @RequirePermissions('catalogue:read')
  @ApiOperation({ summary: 'List categories with children/product counts' })
  list(@Query() query: CategoryQueryDto) {
    return this.categories.list(query);
  }

  @Get(':id')
  @RequirePermissions('catalogue:read')
  @ApiOperation({ summary: 'Category detail with children and product preview' })
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.categories.getById(id);
  }

  @Post()
  @RequirePermissions('catalogue:write')
  @ApiOperation({ summary: 'Create category' })
  create(@Body() dto: CreateCategoryDto) {
    return this.categories.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('catalogue:write')
  @ApiOperation({ summary: 'Update category' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCategoryDto) {
    return this.categories.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions('catalogue:write')
  @ApiOperation({ summary: 'Delete category (blocked when children/products exist)' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.categories.remove(id);
  }
}
