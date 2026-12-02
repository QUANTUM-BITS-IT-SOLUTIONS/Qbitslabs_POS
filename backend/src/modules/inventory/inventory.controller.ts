import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { InventoryService } from './inventory.service';
import {
  AdjustmentDto,
  CreateTransferDto,
  InventoryQueryDto,
  LedgerQueryDto,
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
}
