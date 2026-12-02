import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { paginate, PagedResult } from '../../common/dto/pagination.dto';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';
import { AddPaymentDto, PaymentsQueryDto } from './dto/payments.dto';

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(q: PaymentsQueryDto): Promise<PagedResult<unknown>> {
    const where: Prisma.PaymentWhereInput = {};
    if (q.saleId) where.saleId = q.saleId;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        ...paginate(q.page, q.pageSize),
        orderBy: { createdAt: 'desc' },
        include: {
          sale: { select: { id: true, invoiceNumber: true, grandTotal: true, status: true } },
        },
      }),
      this.prisma.payment.count({ where }),
    ]);
    return { items, total, page: q.page ?? 1, pageSize: q.pageSize ?? 20 };
  }

  async forSale(saleId: string) {
    const sale = await this.prisma.sale.findUnique({ where: { id: saleId } });
    if (!sale) throw new NotFoundException('Sale not found');
    return this.prisma.payment.findMany({
      where: { saleId },
      orderBy: { createdAt: 'asc' },
      include: { sale: { select: { id: true, invoiceNumber: true } } },
    });
  }

  async add(saleId: string, dto: AddPaymentDto, user: AuthUser) {
    if (dto.amount <= 0) throw new BadRequestException('amount must be positive');

    return this.prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findUnique({ where: { id: saleId } });
      if (!sale) throw new NotFoundException('Sale not found');
      if (sale.status !== 'completed') {
        throw new BadRequestException(
          `Sale is ${sale.status}; payments only allowed on completed sales`,
        );
      }

      const payment = await tx.payment.create({
        data: { saleId, method: dto.method, amount: dto.amount, reference: dto.reference },
        include: { sale: { select: { id: true, invoiceNumber: true } } },
      });

      if (sale.customerId) {
        const customer = await tx.customer.findUnique({ where: { id: sale.customerId } });
        if (customer) {
          const amount = new Prisma.Decimal(dto.amount);
          const current = new Prisma.Decimal(customer.outstandingBalance);
          const isCredit = dto.method === 'credit';
          const next = isCredit ? current.add(amount) : Prisma.Decimal.max(0, current.sub(amount));
          await tx.customer.update({
            where: { id: customer.id },
            data: { outstandingBalance: next },
          });
          await tx.customerLedgerEntry.create({
            data: {
              customerId: customer.id,
              type: isCredit ? 'credit' : 'payment',
              amount,
              description: `${isCredit ? 'Credit' : 'Payment'} on ${sale.invoiceNumber}${dto.reference ? ` (${dto.reference})` : ''}`,
              referenceId: sale.id,
              balanceAfter: next,
              createdById: user.id,
            },
          });
        }
      }

      return payment;
    });
  }
}
