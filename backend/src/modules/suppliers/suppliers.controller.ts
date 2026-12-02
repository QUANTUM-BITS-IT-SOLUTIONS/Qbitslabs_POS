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
import { SuppliersService } from './suppliers.service';
import { CreateSupplierDto, SupplierQueryDto, UpdateSupplierDto } from './dto/supplier.dto';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';

@ApiTags('suppliers')
@ApiBearerAuth()
@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Get()
  @RequirePermissions('suppliers:read')
  @ApiOperation({ summary: 'List suppliers (paged, search, status filter)' })
  list(@Query() query: SupplierQueryDto) {
    return this.suppliers.list(query);
  }

  @Get(':id')
  @RequirePermissions('suppliers:read')
  @ApiOperation({ summary: 'Supplier detail with recent ledger entries' })
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.suppliers.getById(id);
  }

  @Get(':id/purchases')
  @RequirePermissions('suppliers:read')
  @ApiOperation({ summary: 'Paged purchase invoices for a supplier' })
  purchases(@Param('id', ParseUUIDPipe) id: string, @Query() query: PaginationQueryDto) {
    return this.suppliers.purchases(id, query.page ?? 1, query.pageSize ?? 20);
  }

  @Post()
  @RequirePermissions('suppliers:write')
  @ApiOperation({ summary: 'Create supplier (auto supplierCode when absent)' })
  create(@Body() dto: CreateSupplierDto) {
    return this.suppliers.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('suppliers:write')
  @ApiOperation({ summary: 'Update supplier' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateSupplierDto) {
    return this.suppliers.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions('suppliers:write')
  @ApiOperation({ summary: 'Deactivate supplier (soft delete)' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.suppliers.remove(id);
  }
}
