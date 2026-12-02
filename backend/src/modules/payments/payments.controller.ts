import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { PaymentsService } from './payments.service';
import { AddPaymentDto, PaymentsQueryDto } from './dto/payments.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';

@ApiTags('payments')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get()
  @RequirePermissions('sales:read')
  @ApiOperation({ summary: 'Paged payments, optionally filtered by saleId' })
  list(@Query() q: PaymentsQueryDto) {
    return this.payments.list(q);
  }

  @Get('sale/:saleId')
  @RequirePermissions('sales:read')
  @ApiOperation({ summary: 'All payments for a sale' })
  forSale(@Param('saleId') saleId: string) {
    return this.payments.forSale(saleId);
  }

  @Post(':saleId')
  @RequirePermissions('sales:write')
  @ApiOperation({ summary: 'Add a payment to a completed sale (e.g. credit settlement)' })
  add(
    @Param('saleId') saleId: string,
    @Body() dto: AddPaymentDto,
    @Req() req: Request & { user: AuthUser },
  ) {
    return this.payments.add(saleId, dto, req.user);
  }
}
