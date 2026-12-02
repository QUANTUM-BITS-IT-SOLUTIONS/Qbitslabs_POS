import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { StoresService } from './stores.service';
import { CreateStoreDto, UpdateStoreDto } from './dto/store.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';

@ApiTags('stores')
@ApiBearerAuth()
@Controller('stores')
export class StoresController {
  constructor(private readonly stores: StoresService) {}

  @Get()
  @RequirePermissions('stores:read')
  @ApiOperation({ summary: 'List stores (with branch/terminal counts)' })
  list() {
    return this.stores.list();
  }

  @Get(':id')
  @RequirePermissions('stores:read')
  @ApiOperation({ summary: 'Get store by id (with branch/terminal counts)' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.stores.findOne(id);
  }

  @Post()
  @RequirePermissions('stores:write')
  @ApiOperation({ summary: 'Create store' })
  create(@Body() dto: CreateStoreDto) {
    return this.stores.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('stores:write')
  @ApiOperation({ summary: 'Update store' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateStoreDto) {
    return this.stores.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions('stores:write')
  @ApiOperation({ summary: 'Delete store (only if no branches/terminals/users)' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.stores.remove(id);
  }
}
