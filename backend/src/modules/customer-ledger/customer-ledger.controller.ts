import { Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { CustomerLedgerService } from './customer-ledger.service';
import { CreateCustomerLedgerEntryDto, CustomerLedgerQueryDto } from './dto/customer-ledger.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';

@ApiTags('customer-ledger')
@ApiBearerAuth()
@Controller('customer-ledger')
export class CustomerLedgerController {
  constructor(private readonly ledger: CustomerLedgerService) {}

  @Get()
  @RequirePermissions('customers:read')
  @ApiOperation({ summary: 'List customer ledger entries (paged, optional customerId)' })
  list(@Query() query: CustomerLedgerQueryDto) {
    return this.ledger.list(query);
  }

  @Post()
  @RequirePermissions('customers:write')
  @ApiOperation({ summary: 'Add ledger entry (credit/payment) and update balance' })
  create(@Body() dto: CreateCustomerLedgerEntryDto, @Req() req: Request & { user?: AuthUser }) {
    return this.ledger.create(dto, req.user);
  }
}
