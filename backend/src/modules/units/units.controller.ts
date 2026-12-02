import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UnitsService } from './units.service';
import { CreateUnitDto, UpdateUnitDto } from './dto/unit.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';

@ApiTags('units')
@ApiBearerAuth()
@Controller('units')
export class UnitsController {
  constructor(private readonly units: UnitsService) {}

  @Get()
  @RequirePermissions('catalogue:read')
  @ApiOperation({ summary: 'List all units' })
  list() {
    return this.units.list();
  }

  @Post()
  @RequirePermissions('catalogue:write')
  @ApiOperation({ summary: 'Create unit' })
  create(@Body() dto: CreateUnitDto) {
    return this.units.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('catalogue:write')
  @ApiOperation({ summary: 'Update unit' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUnitDto) {
    return this.units.update(id, dto);
  }
}
