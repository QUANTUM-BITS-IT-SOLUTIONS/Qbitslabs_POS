import { Body, Controller, Get, Post, Put, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { CashService } from './cash.service';
import { CashQueryDto, CloseDayDto, SetOpeningCashDto } from './dto/cash.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';

@ApiTags('cash')
@ApiBearerAuth()
@Controller('cash')
export class CashController {
  constructor(private readonly cash: CashService) {}

  @Get('movements')
  @RequirePermissions('expenses:read')
  @ApiOperation({ summary: 'Cash drawer movements for a day' })
  movements(@Query() query: CashQueryDto, @Req() req: Request & { user?: AuthUser }) {
    return this.cash.movements(query, req.user!);
  }

  @Get('day')
  @RequirePermissions('expenses:read')
  @ApiOperation({ summary: 'Day cash summary: opening, expected, sales, expenses, closing status' })
  day(@Query() query: CashQueryDto, @Req() req: Request & { user?: AuthUser }) {
    return this.cash.daySummary(query, req.user!);
  }

  @Put('day/opening')
  @RequirePermissions('expenses:write')
  @ApiOperation({ summary: 'Set opening cash float for a day' })
  setOpening(@Body() dto: SetOpeningCashDto, @Req() req: Request & { user: AuthUser }) {
    return this.cash.setOpeningCash(dto, req.user);
  }

  @Post('day/close')
  @RequirePermissions('expenses:write')
  @ApiOperation({ summary: 'Close the day with actual counted cash' })
  close(@Body() dto: CloseDayDto, @Req() req: Request & { user: AuthUser }) {
    return this.cash.closeDay(dto, req.user);
  }
}
