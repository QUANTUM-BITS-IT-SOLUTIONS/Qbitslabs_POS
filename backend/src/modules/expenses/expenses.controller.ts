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
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { ExpensesService } from './expenses.service';
import {
  CreateExpenseCategoryDto,
  CreateExpenseDto,
  ExpenseQueryDto,
  UpdateExpenseDto,
} from './dto/expense.dto';
import { RequirePermissions } from '../../common/decorators/auth.decorators';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';

@ApiTags('expenses')
@ApiBearerAuth()
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get('categories')
  @RequirePermissions('expenses:read')
  @ApiOperation({ summary: 'List expense categories' })
  listCategories() {
    return this.expenses.listCategories();
  }

  @Post('categories')
  @RequirePermissions('expenses:write')
  @ApiOperation({ summary: 'Create expense category' })
  createCategory(@Body() dto: CreateExpenseCategoryDto) {
    return this.expenses.createCategory(dto);
  }

  @Get()
  @RequirePermissions('expenses:read')
  @ApiOperation({ summary: 'List expenses (paged; category/date/method/store filters)' })
  list(@Query() query: ExpenseQueryDto, @Req() req: Request & { user?: AuthUser }) {
    return this.expenses.list(query, req.user);
  }

  @Get(':id')
  @RequirePermissions('expenses:read')
  @ApiOperation({ summary: 'Expense detail' })
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.expenses.getById(id);
  }

  @Post()
  @RequirePermissions('expenses:write')
  @ApiOperation({ summary: 'Create expense (auto expenseNumber, storeId/createdById defaults)' })
  create(@Body() dto: CreateExpenseDto, @Req() req: Request & { user: AuthUser }) {
    return this.expenses.create(dto, req.user);
  }

  @Patch(':id')
  @RequirePermissions('expenses:write')
  @ApiOperation({ summary: 'Update expense (description, category, amount, paymentMethod)' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateExpenseDto) {
    return this.expenses.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions('expenses:write')
  @ApiOperation({ summary: 'Delete expense' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.expenses.remove(id);
  }
}
