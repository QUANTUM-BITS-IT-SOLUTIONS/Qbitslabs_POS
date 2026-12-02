import { Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { ReturnsService } from './returns.service';
import { CreateReturnDto, ReturnsQueryDto } from './dto/returns.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';

@ApiTags('returns')
@ApiBearerAuth()
@Controller('returns')
export class ReturnsController {
  constructor(private readonly returns: ReturnsService) {}

  @Get()
  @RequirePermissions('sales:read')
  @ApiOperation({ summary: 'Paged sale returns with original invoice and items' })
  list(@Query() q: ReturnsQueryDto) {
    return this.returns.list(q);
  }

  @Post()
  @RequirePermissions('sales:write')
  @ApiOperation({ summary: 'Create a sale return — restocks items, posts refund sale' })
  create(@Body() dto: CreateReturnDto, @Req() req: Request & { user: AuthUser }) {
    return this.returns.create(dto, req.user);
  }
}
