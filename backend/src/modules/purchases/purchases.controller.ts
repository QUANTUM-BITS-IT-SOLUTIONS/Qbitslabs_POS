import {
  Body,
  Controller,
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
import { PurchasesService } from './purchases.service';
import {
  CreatePurchaseOrderDto,
  CreatePurchaseReturnDto,
  PurchaseInvoiceQueryDto,
  PurchaseOrderQueryDto,
  PurchaseReturnQueryDto,
  ReceiveOrderDto,
  UpdatePurchaseOrderDto,
} from './dto/purchases.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';

@ApiTags('purchases')
@ApiBearerAuth()
@Controller()
export class PurchasesController {
  constructor(private readonly purchases: PurchasesService) {}

  @Get('purchase-orders')
  @RequirePermissions('purchases:read')
  @ApiOperation({ summary: 'List purchase orders (paged, filterable)' })
  listOrders(@Query() q: PurchaseOrderQueryDto) {
    return this.purchases.listOrders(q);
  }

  @Post('purchase-orders')
  @RequirePermissions('purchases:write')
  @ApiOperation({ summary: 'Create a draft purchase order' })
  createOrder(@Body() dto: CreatePurchaseOrderDto, @Req() req: Request & { user: AuthUser }) {
    return this.purchases.createOrder(dto, req.user);
  }

  @Get('purchase-orders/:id')
  @RequirePermissions('purchases:read')
  @ApiOperation({ summary: 'Purchase order detail' })
  getOrder(@Param('id', ParseUUIDPipe) id: string) {
    return this.purchases.getOrder(id);
  }

  @Patch('purchase-orders/:id')
  @RequirePermissions('purchases:write')
  @ApiOperation({ summary: 'Update a draft purchase order (header + replace items)' })
  updateOrder(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePurchaseOrderDto) {
    return this.purchases.updateOrder(id, dto);
  }

  @Post('purchase-orders/:id/send')
  @RequirePermissions('purchases:write')
  @ApiOperation({ summary: 'Mark purchase order as sent to supplier' })
  sendOrder(@Param('id', ParseUUIDPipe) id: string) {
    return this.purchases.sendOrder(id);
  }

  @Post('purchase-orders/:id/receive')
  @RequirePermissions('purchases:write')
  @ApiOperation({ summary: 'Receive goods — creates purchase invoice, stock & ledger entries' })
  receiveOrder(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReceiveOrderDto,
    @Req() req: Request & { user: AuthUser },
  ) {
    return this.purchases.receiveOrder(id, dto, req.user);
  }

  @Post('purchase-orders/:id/cancel')
  @RequirePermissions('purchases:write')
  @ApiOperation({ summary: 'Cancel a draft/sent purchase order' })
  cancelOrder(@Param('id', ParseUUIDPipe) id: string) {
    return this.purchases.cancelOrder(id);
  }

  @Get('purchase-invoices')
  @RequirePermissions('purchases:read')
  @ApiOperation({ summary: 'List purchase invoices (paged)' })
  listInvoices(@Query() q: PurchaseInvoiceQueryDto) {
    return this.purchases.listInvoices(q);
  }

  @Get('purchase-invoices/:id')
  @RequirePermissions('purchases:read')
  @ApiOperation({ summary: 'Purchase invoice detail' })
  getInvoice(@Param('id', ParseUUIDPipe) id: string) {
    return this.purchases.getInvoice(id);
  }

  @Get('purchase-returns')
  @RequirePermissions('purchases:read')
  @ApiOperation({ summary: 'List purchase returns (paged)' })
  listReturns(@Query() q: PurchaseReturnQueryDto) {
    return this.purchases.listReturns(q);
  }

  @Post('purchase-returns')
  @RequirePermissions('purchases:write')
  @ApiOperation({ summary: 'Return purchased items — credit note invoice + stock decrement' })
  createReturn(@Body() dto: CreatePurchaseReturnDto, @Req() req: Request & { user: AuthUser }) {
    return this.purchases.createReturn(dto, req.user);
  }
}
