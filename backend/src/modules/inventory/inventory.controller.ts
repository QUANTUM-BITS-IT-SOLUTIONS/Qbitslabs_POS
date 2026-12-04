import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { InventoryService } from './inventory.service';
import {
  AdjustmentDto,
  CompleteStockCountDto,
  CreateStockCountDto,
  CreateTransferDto,
  DamagedExpiredDto,
  InventoryQueryDto,
  LedgerQueryDto,
  StockCountQueryDto,
  SupplierReturnDto,
  TransfersQueryDto,
} from './dto/inventory.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';

@ApiTags('inventory')
@ApiBearerAuth()
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get()
  @RequirePermissions('inventory:read')
  @ApiOperation({ summary: 'Paged stock overview — products with stock levels' })
  overview(@Query() q: InventoryQueryDto) {
    return this.inventory.overview(q);
  }

  @Get('ledger')
  @RequirePermissions('inventory:read')
  @ApiOperation({ summary: 'Paged stock movement ledger' })
  ledger(@Query() q: LedgerQueryDto) {
    return this.inventory.ledger(q);
  }

  @Get('low-stock')
  @RequirePermissions('inventory:read')
  @ApiOperation({ summary: 'Products at or below minimum stock' })
  lowStock() {
    return this.inventory.lowStock();
  }

  @Get('valuation')
  @RequirePermissions('inventory:read')
  @ApiOperation({ summary: 'Stock valuation at cost and selling price' })
  valuation() {
    return this.inventory.valuation();
  }

  @Post('adjustments')
  @RequirePermissions('inventory:write')
  @ApiOperation({ summary: 'Create a stock adjustment (signed delta)' })
  adjust(@Body() dto: AdjustmentDto, @Req() req: Request & { user: AuthUser }) {
    return this.inventory.createAdjustment(dto, req.user);
  }

  @Get('transfers')
  @RequirePermissions('inventory:read')
  @ApiOperation({ summary: 'Paged stock transfers' })
  transfers(@Query() q: TransfersQueryDto) {
    return this.inventory.listTransfers(q);
  }

  @Post('transfers')
  @RequirePermissions('inventory:write')
  @ApiOperation({ summary: 'Create a stock transfer (status pending)' })
  createTransfer(@Body() dto: CreateTransferDto, @Req() req: Request & { user: AuthUser }) {
    return this.inventory.createTransfer(dto, req.user);
  }

  @Post('transfers/:id/dispatch')
  @RequirePermissions('inventory:write')
  @ApiOperation({ summary: 'Dispatch transfer — decrements source stock' })
  dispatch(@Param('id') id: string, @Req() req: Request & { user: AuthUser }) {
    return this.inventory.dispatchTransfer(id, req.user);
  }

  @Post('transfers/:id/receive')
  @RequirePermissions('inventory:write')
  @ApiOperation({ summary: 'Receive transfer — increments destination stock' })
  receive(@Param('id') id: string, @Req() req: Request & { user: AuthUser }) {
    return this.inventory.receiveTransfer(id, req.user);
  }

  // ── Stock counts ──────────────────────────────────────────────────────

  @Get('stock-counts')
  @RequirePermissions('inventory:read')
  @ApiOperation({ summary: 'List stock counts' })
  stockCounts(@Query() q: StockCountQueryDto) {
    return this.inventory.listStockCounts(q);
  }

  @Get('stock-counts/:id')
  @RequirePermissions('inventory:read')
  @ApiOperation({ summary: 'Stock count detail with items' })
  stockCount(@Param('id') id: string) {
    return this.inventory.getStockCount(id);
  }

  @Post('stock-counts')
  @RequirePermissions('inventory:write')
  @ApiOperation({ summary: 'Create a stock count session' })
  createStockCount(@Body() dto: CreateStockCountDto, @Req() req: Request & { user: AuthUser }) {
    return this.inventory.createStockCount(dto, req.user);
  }

  @Post('stock-counts/:id/items/:productId')
  @RequirePermissions('inventory:write')
  @ApiOperation({ summary: 'Update counted quantity for a stock count item' })
  updateStockCountItem(
    @Param('id') id: string,
    @Param('productId') productId: string,
    @Body('countedQty') countedQty: number,
  ) {
    return this.inventory.updateStockCountItem(id, productId, countedQty);
  }

  @Post('stock-counts/:id/complete')
  @RequirePermissions('inventory:write')
  @ApiOperation({ summary: 'Complete stock count — apply variances as movements' })
  completeStockCount(
    @Param('id') id: string,
    @Body() dto: CompleteStockCountDto,
    @Req() req: Request & { user: AuthUser },
  ) {
    return this.inventory.completeStockCount(id, dto, req.user);
  }

  @Post('stock-counts/:id/cancel')
  @RequirePermissions('inventory:write')
  @ApiOperation({ summary: 'Cancel a stock count' })
  cancelStockCount(@Param('id') id: string) {
    return this.inventory.cancelStockCount(id);
  }

  // ── Write-offs ────────────────────────────────────────────────────────

  @Post('write-offs')
  @RequirePermissions('inventory:write')
  @ApiOperation({ summary: 'Write off damaged or expired stock' })
  writeOff(@Body() dto: DamagedExpiredDto, @Req() req: Request & { user: AuthUser }) {
    return this.inventory.writeOff(dto, req.user);
  }

  @Post('supplier-returns')
  @RequirePermissions('inventory:write')
  @ApiOperation({ summary: 'Return stock to supplier' })
  supplierReturn(@Body() dto: SupplierReturnDto, @Req() req: Request & { user: AuthUser }) {
    return this.inventory.supplierReturn(dto, req.user);
  }

  // ── Price history & alerts ────────────────────────────────────────────

  @Get('price-history/:productId')
  @RequirePermissions('inventory:read')
  @ApiOperation({ summary: 'Price change history for a product' })
  priceHistory(@Param('productId') productId: string) {
    return this.inventory.getPriceHistory(productId);
  }

  @Get('reorder-alerts')
  @RequirePermissions('inventory:read')
  @ApiOperation({ summary: 'Products below reorder point' })
  reorderAlerts() {
    return this.inventory.reorderAlerts();
  }
}
