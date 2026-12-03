import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CashQueryDto, CloseDayDto, SetOpeningCashDto } from './dto/cash.dto';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';

const r2 = (v: number) => Math.round(v * 100) / 100;
const n = (v: Prisma.Decimal | number | null | undefined) => Number(v ?? 0);

@Injectable()
export class CashService {
  constructor(private readonly prisma: PrismaService) {}

  private requireStoreId(user: AuthUser): string {
    if (!user.storeId) throw new BadRequestException('No store assigned to this user');
    return user.storeId;
  }

  private dayRange(date?: string): { start: Date; end: Date } {
    const start = date ? new Date(`${date}T00:00:00.000Z`) : new Date();
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);
    return { start, end };
  }

  private dateKey(d: Date): string {
    return d.toISOString().slice(0, 10);
  }

  async movements(query: CashQueryDto, user: AuthUser) {
    const storeId = query.storeId ?? user.storeId ?? undefined;
    const { start, end } = this.dayRange(query.date);
    return this.prisma.cashMovement.findMany({
      where: {
        ...(storeId && { storeId }),
        createdAt: { gte: start, lt: end },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async daySummary(query: CashQueryDto, user: AuthUser) {
    const storeId = this.requireStoreId(user);
    const { start, end } = this.dayRange(query.date);
    const day = this.dateKey(start);

    const closing = await this.prisma.dayClosing.findUnique({
      where: { storeId_date: { storeId, date: start } },
      include: { user: { select: { name: true } } },
    });

    const [openingAgg, cashSalesAgg, cashExpensesAgg, manualAgg, salesAgg, expensesAgg] =
      await Promise.all([
        this.prisma.cashMovement.aggregate({
          _sum: { amount: true },
          where: { storeId, type: 'opening', createdAt: { gte: start, lt: end } },
        }),
        this.prisma.payment.aggregate({
          _sum: { amount: true },
          where: {
            method: 'cash',
            sale: {
              is: {
                storeId,
                type: 'sale',
                status: 'completed',
                createdAt: { gte: start, lt: end },
              },
            },
          },
        }),
        this.prisma.expense.aggregate({
          _sum: { amount: true },
          where: {
            storeId,
            paymentMethod: 'cash',
            createdAt: { gte: start, lt: end },
          },
        }),
        this.prisma.cashMovement.aggregate({
          _sum: { amount: true },
          where: {
            storeId,
            type: { in: ['deposit', 'withdrawal'] },
            createdAt: { gte: start, lt: end },
          },
        }),
        this.prisma.sale.aggregate({
          _sum: { grandTotal: true },
          where: {
            storeId,
            type: 'sale',
            status: 'completed',
            createdAt: { gte: start, lt: end },
          },
        }),
        this.prisma.expense.aggregate({
          _sum: { amount: true },
          where: { storeId, createdAt: { gte: start, lt: end } },
        }),
      ]);

    const openingCash = r2(n(closing?.openingCash ?? openingAgg._sum.amount));
    const totalSales = r2(n(salesAgg._sum.grandTotal));
    const totalExpenses = r2(n(expensesAgg._sum.amount));
    const expectedCash = r2(
      openingCash +
        n(cashSalesAgg._sum.amount) -
        n(cashExpensesAgg._sum.amount) +
        n(manualAgg._sum.amount),
    );

    if (closing?.status === 'closed') {
      return {
        id: closing.id,
        storeId,
        date: day,
        openingCash: n(closing.openingCash),
        expectedCash: n(closing.expectedCash),
        actualCash: n(closing.actualCash),
        difference: n(closing.difference),
        totalSales: n(closing.totalSales),
        totalExpenses: n(closing.totalExpenses),
        status: closing.status,
        closedBy: (closing.user as { name?: string } | null)?.name,
        closedAt: closing.closedAt?.toISOString(),
      };
    }

    return {
      id: null,
      storeId,
      date: day,
      openingCash,
      expectedCash,
      actualCash: 0,
      difference: 0,
      totalSales,
      totalExpenses,
      status: 'open',
      closedBy: undefined,
      closedAt: undefined,
    };
  }

  async setOpeningCash(dto: SetOpeningCashDto, user: AuthUser) {
    const storeId = this.requireStoreId(user);
    const { start, end } = this.dayRange(dto.date);

    const existing = await this.prisma.dayClosing.findUnique({
      where: { storeId_date: { storeId, date: start } },
      select: { status: true },
    });
    if (existing?.status === 'closed') {
      throw new BadRequestException('Day is already closed; opening cash cannot be changed');
    }

    await this.prisma.$transaction([
      this.prisma.dayClosing.upsert({
        where: { storeId_date: { storeId, date: start } },
        create: {
          storeId,
          date: start,
          openingCash: dto.amount,
          expectedCash: 0,
          actualCash: 0,
          difference: 0,
          totalSales: 0,
          totalExpenses: 0,
        },
        update: { openingCash: dto.amount },
      }),
      this.prisma.cashMovement.deleteMany({
        where: { storeId, type: 'opening', createdAt: { gte: start, lt: end } },
      }),
      this.prisma.cashMovement.create({
        data: {
          storeId,
          type: 'opening',
          amount: dto.amount,
          description: 'Opening cash float',
          createdAt: start,
          createdById: user.id,
        },
      }),
    ]);

    return this.daySummary({ date: dto.date }, user);
  }

  async closeDay(dto: CloseDayDto, user: AuthUser) {
    const storeId = this.requireStoreId(user);
    const { start } = this.dayRange(dto.date);

    const existing = await this.prisma.dayClosing.findUnique({
      where: { storeId_date: { storeId, date: start } },
      select: { status: true },
    });
    if (existing?.status === 'closed') {
      throw new BadRequestException('Day is already closed');
    }

    const summary = (await this.daySummary({ date: dto.date }, user)) as {
      openingCash: number;
      expectedCash: number;
      totalSales: number;
      totalExpenses: number;
    };
    const difference = r2(dto.actualCash - summary.expectedCash);

    const closing = await this.prisma.$transaction(async (tx) => {
      const dc = await tx.dayClosing.upsert({
        where: { storeId_date: { storeId, date: start } },
        create: {
          storeId,
          date: start,
          openingCash: summary.openingCash,
          expectedCash: summary.expectedCash,
          actualCash: dto.actualCash,
          difference,
          totalSales: summary.totalSales,
          totalExpenses: summary.totalExpenses,
          status: 'closed',
          closedById: user.id,
          closedAt: new Date(),
        },
        update: {
          openingCash: summary.openingCash,
          expectedCash: summary.expectedCash,
          actualCash: dto.actualCash,
          difference,
          totalSales: summary.totalSales,
          totalExpenses: summary.totalExpenses,
          status: 'closed',
          closedById: user.id,
          closedAt: new Date(),
        },
      });
      await tx.cashMovement.create({
        data: {
          storeId,
          type: 'closing',
          amount: -dto.actualCash,
          description: `Day closing ${this.dateKey(start)}`,
          createdById: user.id,
        },
      });
      return dc;
    });

    return this.daySummary({ date: dto.date }, user).then(() => ({
      id: closing.id,
      storeId,
      date: this.dateKey(start),
      openingCash: summary.openingCash,
      expectedCash: summary.expectedCash,
      actualCash: dto.actualCash,
      difference,
      totalSales: summary.totalSales,
      totalExpenses: summary.totalExpenses,
      status: 'closed' as const,
      closedBy: user.name,
      closedAt: closing.closedAt?.toISOString(),
    }));
  }
}
