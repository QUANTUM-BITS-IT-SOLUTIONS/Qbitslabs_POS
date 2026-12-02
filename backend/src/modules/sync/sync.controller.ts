import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SyncService } from './sync.service';
import { CreateSyncEventDto, SyncEventQueryDto } from './dto/sync.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';

@ApiTags('sync')
@ApiBearerAuth()
@Controller('sync')
export class SyncController {
  constructor(private readonly sync: SyncService) {}

  @Get('events')
  @RequirePermissions('sync:read')
  @ApiOperation({ summary: 'List sync events (paged; filter processed=false for pending queue)' })
  listEvents(@Query() q: SyncEventQueryDto) {
    return this.sync.listEvents(q);
  }

  @Post('events')
  @RequirePermissions('sync:write')
  @ApiOperation({ summary: 'Enqueue a sync event (used by offline terminals)' })
  createEvent(@Body() dto: CreateSyncEventDto) {
    return this.sync.createEvent(dto);
  }

  @Post('events/:id/processed')
  @RequirePermissions('sync:write')
  @ApiOperation({ summary: 'Mark a sync event as processed' })
  markProcessed(@Param('id', ParseUUIDPipe) id: string) {
    return this.sync.markProcessed(id);
  }

  @Get('status')
  @RequirePermissions('sync:read')
  @ApiOperation({ summary: 'Sync queue status — pending count and last event time' })
  status() {
    return this.sync.status();
  }
}
