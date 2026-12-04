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
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { ProductsService } from './products.service';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';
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

  @Get('export')
  @RequirePermissions('products:read')
  @ApiOperation({ summary: 'Export all products as JSON for backup/migration' })
  export() {
    return this.products.exportAll();
  }

  @Post('import')
  @RequirePermissions('products:write')
  @ApiOperation({ summary: 'Bulk import products from JSON array' })
  import(@Body() body: { products: Record<string, unknown>[] }) {
    return this.products.importMany(body.products ?? []);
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
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
    @Req() req: Request & { user: AuthUser },
  ) {
    return this.products.update(id, dto, req.user.id);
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

  // ── Product suppliers ─────────────────────────────────────────────────

  @Post(':id/suppliers')
  @RequirePermissions('products:write')
  @ApiOperation({ summary: 'Link a supplier to a product with purchase price' })
  addSupplier(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: { supplierId: string; purchasePrice: number; isPreferred?: boolean },
  ) {
    return this.products.addSupplier(id, dto);
  }

  @Delete(':id/suppliers/:supplierId')
  @RequirePermissions('products:write')
  @ApiOperation({ summary: 'Remove supplier link from product' })
  removeSupplier(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('supplierId', ParseUUIDPipe) supplierId: string,
  ) {
    return this.products.removeSupplier(id, supplierId);
  }

  // ── Selling units ─────────────────────────────────────────────────────

  @Post(':id/selling-units')
  @RequirePermissions('products:write')
  @ApiOperation({ summary: 'Add a selling unit (e.g. 500g pack) to a product' })
  addSellingUnit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: { unitId: string; quantity: number; sellingPrice: number; barcode?: string; isDefault?: boolean },
  ) {
    return this.products.addSellingUnit(id, dto);
  }

  @Delete(':id/selling-units/:unitId')
  @RequirePermissions('products:write')
  @ApiOperation({ summary: 'Remove a selling unit from a product' })
  removeSellingUnit(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('unitId', ParseUUIDPipe) unitId: string,
  ) {
    return this.products.removeSellingUnit(id, unitId);
  }

  // ── Batches ───────────────────────────────────────────────────────────

  @Post(':id/batches')
  @RequirePermissions('products:write')
  @ApiOperation({ summary: 'Add or update a product batch with expiry' })
  addBatch(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: { batchNumber: string; expiryDate?: string; quantity: number; purchasePrice: number },
  ) {
    return this.products.addBatch(id, dto);
  }

  @Delete(':id/batches/:batchId')
  @RequirePermissions('products:write')
  @ApiOperation({ summary: 'Remove a product batch' })
  removeBatch(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('batchId', ParseUUIDPipe) batchId: string,
  ) {
    return this.products.removeBatch(id, batchId);
  }
}
