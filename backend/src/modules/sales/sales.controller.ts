import { Body, Controller, Delete, Get, Param, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { SalesService } from './sales.service';
import { CompleteSaleDto, HoldBillDto, SalesQueryDto } from './dto/sales.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';

@ApiTags('sales')
@ApiBearerAuth()
@Controller('sales')
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  @Get()
  @RequirePermissions('sales:read')
  @ApiOperation({ summary: 'Paged sales list with items, payments, customer, cashier' })
  list(@Query() q: SalesQueryDto) {
    return this.sales.list(q);
  }

  @Get('held')
  @RequirePermissions('sales:read')
  @ApiOperation({ summary: 'List held (parked) bills' })
  held() {
    return this.sales.listHeld();
  }

  @Post('hold')
  @RequirePermissions('sales:write')
  @ApiOperation({ summary: 'Hold a bill (save cart payload)' })
  hold(@Body() dto: HoldBillDto, @Req() req: Request & { user: AuthUser }) {
    return this.sales.hold(dto, req.user);
  }

  @Post('held/:id/resume')
  @RequirePermissions('sales:write')
  @ApiOperation({ summary: 'Resume a held bill — returns payload, marks resumed' })
  resumeHeld(@Param('id') id: string) {
    return this.sales.resumeHeld(id);
  }

  @Delete('held/:id')
  @RequirePermissions('sales:write')
  @ApiOperation({ summary: 'Delete a held bill' })
  deleteHeld(@Param('id') id: string) {
    return this.sales.deleteHeld(id);
  }

  @Post('complete')
  @RequirePermissions('sales:write')
  @ApiOperation({ summary: 'Complete a sale — creates invoice, items, payments, stock movements' })
  complete(@Body() dto: CompleteSaleDto, @Req() req: Request & { user: AuthUser }) {
    return this.sales.complete(dto, req.user);
  }

  @Get(':id')
  @RequirePermissions('sales:read')
  @ApiOperation({ summary: 'Sale detail' })
  detail(@Param('id') id: string) {
    return this.sales.detail(id);
  }

  @Post(':id/cancel')
  @RequirePermissions('sales:write')
  @ApiOperation({ summary: 'Cancel a completed sale and restore stock' })
  cancel(@Param('id') id: string, @Req() req: Request & { user: AuthUser }) {
    return this.sales.cancel(id, req.user);
  }
}
