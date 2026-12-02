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
import { BarcodesService } from './barcodes.service';
import { BarcodeQueryDto, CreateBarcodeDto, UpdateBarcodeDto } from './dto/barcode.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';

@ApiTags('barcodes')
@ApiBearerAuth()
@Controller('barcodes')
export class BarcodesController {
  constructor(private readonly barcodes: BarcodesService) {}

  @Get()
  @RequirePermissions('products:read')
  @ApiOperation({ summary: 'List barcodes (paged, filter by productId/search)' })
  list(@Query() query: BarcodeQueryDto) {
    return this.barcodes.list(query);
  }

  @Post()
  @RequirePermissions('products:write')
  @ApiOperation({ summary: 'Create barcode' })
  create(@Body() dto: CreateBarcodeDto) {
    return this.barcodes.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('products:write')
  @ApiOperation({ summary: 'Update barcode' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateBarcodeDto) {
    return this.barcodes.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions('products:write')
  @ApiOperation({ summary: 'Delete barcode (primary cannot be deleted)' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.barcodes.remove(id);
  }
}
