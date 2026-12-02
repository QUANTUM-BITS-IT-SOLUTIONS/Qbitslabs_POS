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
import { ProductsService } from './products.service';
import {
  CreateProductBarcodeDto,
  CreateProductDto,
  ProductQueryDto,
  UpdateProductBarcodeDto,
  UpdateProductDto,
} from './dto/product.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';

@ApiTags('products')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @RequirePermissions('products:read')
  @ApiOperation({ summary: 'List products (paged, filters + computed stock)' })
  list(@Query() query: ProductQueryDto) {
    return this.products.list(query);
  }

  @Get('barcode/:code')
  @RequirePermissions('products:read')
  @ApiOperation({ summary: 'Lookup product by barcode' })
  findByBarcode(@Param('code') code: string) {
    return this.products.findByBarcode(code);
  }

  @Get(':id')
  @RequirePermissions('products:read')
  @ApiOperation({ summary: 'Product detail with relations and per-store stock' })
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.products.getById(id);
  }

  @Post()
  @RequirePermissions('products:write')
  @ApiOperation({ summary: 'Create product (optionally with primary barcode)' })
  create(@Body() dto: CreateProductDto) {
    return this.products.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('products:write')
  @ApiOperation({ summary: 'Update product' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProductDto) {
    return this.products.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions('products:write')
  @ApiOperation({ summary: 'Archive product (soft delete)' })
  archive(@Param('id', ParseUUIDPipe) id: string) {
    return this.products.archive(id);
  }

  @Post(':id/barcodes')
  @RequirePermissions('products:write')
  @ApiOperation({ summary: 'Add barcode to product' })
  addBarcode(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateProductBarcodeDto) {
    return this.products.addBarcode(id, dto);
  }

  @Patch(':id/barcodes/:barcodeId')
  @RequirePermissions('products:write')
  @ApiOperation({ summary: 'Update product barcode' })
  updateBarcode(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('barcodeId', ParseUUIDPipe) barcodeId: string,
    @Body() dto: UpdateProductBarcodeDto,
  ) {
    return this.products.updateBarcode(id, barcodeId, dto);
  }

  @Delete(':id/barcodes/:barcodeId')
  @RequirePermissions('products:write')
  @ApiOperation({ summary: 'Delete product barcode (primary cannot be deleted)' })
  removeBarcode(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('barcodeId', ParseUUIDPipe) barcodeId: string,
  ) {
    return this.products.removeBarcode(id, barcodeId);
  }
}
