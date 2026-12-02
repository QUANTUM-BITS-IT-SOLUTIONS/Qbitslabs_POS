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
import { TerminalsService } from './terminals.service';
import { CreateTerminalDto, TerminalQueryDto, UpdateTerminalDto } from './dto/terminal.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';

@ApiTags('terminals')
@ApiBearerAuth()
@Controller('terminals')
export class TerminalsController {
  constructor(private readonly terminals: TerminalsService) {}

  @Get()
  @RequirePermissions('terminals:read')
  @ApiOperation({ summary: 'List terminals (paged, filter by storeId/status)' })
  list(@Query() query: TerminalQueryDto) {
    return this.terminals.list(query);
  }

  @Get(':id')
  @RequirePermissions('terminals:read')
  @ApiOperation({ summary: 'Get terminal by id' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.terminals.findOne(id);
  }

  @Post()
  @RequirePermissions('terminals:write')
  @ApiOperation({ summary: 'Create terminal (code unique per store)' })
  create(@Body() dto: CreateTerminalDto) {
    return this.terminals.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('terminals:write')
  @ApiOperation({ summary: 'Update terminal (name, status)' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTerminalDto) {
    return this.terminals.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions('terminals:write')
  @ApiOperation({ summary: 'Delete terminal' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.terminals.remove(id);
  }
}
