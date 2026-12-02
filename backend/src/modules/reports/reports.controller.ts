import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { ReportQueryDto } from './dto/reports.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';

@ApiTags('reports')
@ApiBearerAuth()
@Controller('reports')
@RequirePermissions('reports:read')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('sales-summary')
  @ApiOperation({ summary: 'Sales dashboard metrics, trend, breakdowns, top products' })
  salesSummary(@Query() q: ReportQueryDto) {
    return this.reports.salesSummary(q);
  }

  @Get('profit-summary')
  @ApiOperation({ summary: 'Gross profit, margin and profit by category' })
  profitSummary(@Query() q: ReportQueryDto) {
    return this.reports.profitSummary(q);
  }

  @Get('inventory')
  @ApiOperation({ summary: 'Stock levels, valuation and dead stock' })
  inventory() {
    return this.reports.inventory();
  }

  @Get('gst')
  @ApiOperation({ summary: 'GST summary computed from sale item gstRate (intra-state: CGST+SGST)' })
  gst(@Query() q: ReportQueryDto) {
    return this.reports.gst(q);
  }

  @Get('customers')
  @ApiOperation({ summary: 'Customer counts, outstanding and top customers' })
  customers() {
    return this.reports.customers();
  }

  @Get('suppliers')
  @ApiOperation({ summary: 'Supplier counts, payable and top suppliers' })
  suppliers() {
    return this.reports.suppliers();
  }
}
