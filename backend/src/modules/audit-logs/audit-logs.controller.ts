import { Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuditLogsService } from './audit-logs.service';
import { AuditLogQueryDto, CreateAuditLogDto } from './dto/audit-logs.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';

@ApiTags('audit-logs')
@ApiBearerAuth()
@Controller('audit-logs')
export class AuditLogsController {
  constructor(private readonly auditLogs: AuditLogsService) {}

  @Get()
  @RequirePermissions('audit:read')
  @ApiOperation({ summary: 'List audit logs (paged, filterable)' })
  list(@Query() q: AuditLogQueryDto) {
    return this.auditLogs.list(q);
  }

  @Post()
  @RequirePermissions('audit:write')
  @ApiOperation({ summary: 'Create an audit log entry (internal/event use)' })
  create(@Body() dto: CreateAuditLogDto, @Req() req: Request & { user?: AuthUser }) {
    return this.auditLogs.create(dto, req);
  }
}
