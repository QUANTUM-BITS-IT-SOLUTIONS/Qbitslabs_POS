import { Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { SupplierLedgerService } from './supplier-ledger.service';
import { CreateSupplierLedgerEntryDto, SupplierLedgerQueryDto } from './dto/supplier-ledger.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';

@ApiTags('supplier-ledger')
@ApiBearerAuth()
@Controller('supplier-ledger')
export class SupplierLedgerController {
  constructor(private readonly ledger: SupplierLedgerService) {}

  @Get()
  @RequirePermissions('suppliers:read')
  @ApiOperation({ summary: 'List supplier ledger entries (paged, optional supplierId)' })
  list(@Query() query: SupplierLedgerQueryDto) {
    return this.ledger.list(query);
  }

  @Post()
  @RequirePermissions('suppliers:write')
  @ApiOperation({ summary: 'Add ledger entry (credit/payment) and update balance' })
  create(@Body() dto: CreateSupplierLedgerEntryDto, @Req() req: Request & { user?: AuthUser }) {
    return this.ledger.create(dto, req.user);
  }
}
