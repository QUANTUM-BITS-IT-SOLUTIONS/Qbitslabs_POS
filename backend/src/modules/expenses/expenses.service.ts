import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateExpenseCategoryDto,
  CreateExpenseDto,
  ExpenseQueryDto,
  UpdateExpenseDto,
} from './dto/expense.dto';
import { paginate } from '../../common/dto/pagination.dto';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ExpenseQueryDto, user?: AuthUser) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.ExpenseWhereInput = {};
    const storeId = query.storeId ?? user?.storeId ?? undefined;
    if (storeId) where.storeId = storeId;
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.paymentMethod) where.paymentMethod = query.paymentMethod;
    if (query.from || query.to) {
      where.createdAt = {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      };
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.expense.findMany({
        where,
        include: {
          category: { select: { id: true, name: true } },
          store: { select: { id: true, code: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        ...paginate(page, pageSize),
      }),
      this.prisma.expense.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async getById(id: string) {
    const expense = await this.prisma.expense.findUnique({
      where: { id },
      include: {
        category: { select: { id: true, name: true } },
        store: { select: { id: true, code: true, name: true } },
        terminal: { select: { id: true, code: true, name: true } },
        user: { select: { id: true, name: true, email: true } },
      },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    return expense;
  }

  async create(dto: CreateExpenseDto, user: AuthUser) {
    const category = await this.prisma.expenseCategory.findUnique({
      where: { id: dto.categoryId },
      select: { id: true },
    });
    if (!category) throw new NotFoundException('Expense category not found');
    const expenseNumber = await this.generateNumber();
    const storeId = dto.storeId ?? user.storeId;
    const expense = await this.prisma.expense.create({
      data: {
        expenseNumber,
        categoryId: dto.categoryId,
        description: dto.description,
        amount: dto.amount,
        paymentMethod: dto.paymentMethod,
        storeId,
        terminalId: dto.terminalId,
        createdById: user.id,
      },
      include: { category: { select: { id: true, name: true } } },
    });
    if (dto.paymentMethod === 'cash' && storeId) {
      await this.prisma.cashMovement.create({
        data: {
          storeId,
          type: 'expense',
          amount: new Prisma.Decimal(dto.amount).neg(),
          description: `Expense ${expenseNumber}`,
          referenceId: expense.id,
          createdById: user.id,
        },
      });
    }
    return expense;
  }

  async update(id: string, dto: UpdateExpenseDto) {
    await this.getById(id);
    if (dto.categoryId) {
      const category = await this.prisma.expenseCategory.findUnique({
        where: { id: dto.categoryId },
        select: { id: true },
      });
      if (!category) throw new NotFoundException('Expense category not found');
    }
    return this.prisma.expense.update({
      where: { id },
      data: dto,
      include: { category: { select: { id: true, name: true } } },
    });
  }

  async remove(id: string) {
    await this.getById(id);
    await this.prisma.$transaction([
      this.prisma.cashMovement.deleteMany({ where: { referenceId: id, type: 'expense' } }),
      this.prisma.expense.delete({ where: { id } }),
    ]);
    return { ok: true };
  }

  async listCategories() {
    return this.prisma.expenseCategory.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { expenses: true } } },
    });
  }

  async createCategory(dto: CreateExpenseCategoryDto) {
    const exists = await this.prisma.expenseCategory.findUnique({
      where: { name: dto.name },
      select: { id: true },
    });
    if (exists) throw new BadRequestException('Category name already exists');
    return this.prisma.expenseCategory.create({ data: { name: dto.name } });
  }

  private async generateNumber(): Promise<string> {
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    for (let i = 0; i < 5; i++) {
      const num = `EXP-${stamp}-${String(Math.floor(1000 + Math.random() * 9000))}`;
      const exists = await this.prisma.expense.findUnique({
        where: { expenseNumber: num },
        select: { id: true },
      });
      if (!exists) return num;
    }
    throw new BadRequestException('Could not allocate expense number');
  }
}
