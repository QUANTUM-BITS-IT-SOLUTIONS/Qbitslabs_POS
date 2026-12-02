import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { paginate, PagedResult } from '../../common/dto/pagination.dto';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';
import { CreateReturnDto, ReturnsQueryDto } from './dto/returns.dto';

const r2 = (d: Prisma.Decimal) => d.toDecimalPlaces(2);

@Injectable()
export class ReturnsService {
  constructor(private readonly prisma: PrismaService) {}

  private genNumber(prefix: string): string {
    const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return `${prefix}-${d}-${randomBytes(3).toString('hex').toUpperCase()}`;
  }

  async list(q: ReturnsQueryDto): Promise<PagedResult<unknown>> {
    const where: Prisma.SaleReturnWhereInput = {};
    if (q.saleId) where.saleId = q.saleId;
    if (q.search) where.returnNumber = { contains: q.search, mode: 'insensitive' };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.saleReturn.findMany({
        where,
        ...paginate(q.page, q.pageSize),
        orderBy: { createdAt: 'desc' },
        include: {
          sale: { select: { id: true, invoiceNumber: true, grandTotal: true } },
          returnSale: { select: { id: true, invoiceNumber: true } },
          items: { include: { product: { select: { id: true, name: true, sku: true } } } },
        },
      }),
      this.prisma.saleReturn.count({ where }),
    ]);
    return { items, total, page: q.page ?? 1, pageSize: q.pageSize ?? 20 };
  }

  async create(dto: CreateReturnDto, user: AuthUser) {
    const sale = await this.prisma.sale.findUnique({
      where: { id: dto.saleId },
      include: { items: true, payments: true, customer: true },
    });
    if (!sale) throw new NotFoundException('Sale not found');
    if (sale.status !== 'completed') {
      throw new BadRequestException(`Sale is ${sale.status}; only completed sales can be returned`);
    }

    const saleItemIds = dto.items.map((i) => i.saleItemId);
    const priorReturns = await this.prisma.saleReturnItem.findMany({
      where: { saleItemId: { in: saleItemIds }, return: { saleId: sale.id } },
      select: { saleItemId: true, quantity: true },
    });
    const returnedMap = new Map<string, number>();
    for (const r of priorReturns) {
      returnedMap.set(r.saleItemId, (returnedMap.get(r.saleItemId) ?? 0) + Number(r.quantity));
    }

    const itemMap = new Map(sale.items.map((i) => [i.id, i]));
    const lines = dto.items.map((ri) => {
      const saleItem = itemMap.get(ri.saleItemId);
      if (!saleItem)
        throw new BadRequestException(`Sale item ${ri.saleItemId} not part of this sale`);
      const already = returnedMap.get(ri.saleItemId) ?? 0;
      const remaining = Number(saleItem.quantity) - already;
      if (ri.quantity > remaining + 1e-9) {
        throw new BadRequestException(
          `Return quantity ${ri.quantity} exceeds remaining ${remaining} for ${saleItem.productName}`,
        );
      }
      const amount = r2(new Prisma.Decimal(saleItem.total).mul(ri.quantity).div(saleItem.quantity));
      return { saleItem, quantity: ri.quantity, amount };
    });
    const refundAmount = r2(lines.reduce((s, l) => s.add(l.amount), new Prisma.Decimal(0)));

    const run = () =>
      this.prisma.$transaction(async (tx) => {
        const now = new Date();
        const returnNumber = this.genNumber('RET');
        const returnInvoiceNumber = this.genNumber('INV');

        // Linked sale row of type sale_return carrying the refund
        const returnSale = await tx.sale.create({
          data: {
            invoiceNumber: returnInvoiceNumber,
            type: 'sale_return',
            status: 'completed',
            storeId: sale.storeId,
            terminalId: sale.terminalId,
            customerId: sale.customerId,
            cashierId: user.id,
            subtotal: refundAmount,
            grandTotal: refundAmount,
            notes: `Return for ${sale.invoiceNumber}${dto.reason ? ` — ${dto.reason}` : ''}`,
            completedAt: now,
          },
        });

        for (const l of lines) {
          const si = l.saleItem;
          await tx.saleItem.create({
            data: {
              saleId: returnSale.id,
              productId: si.productId,
              productName: si.productName,
              sku: si.sku,
              quantity: l.quantity,
              unitPrice: si.unitPrice,
              discount: 0,
              gstRate: si.gstRate,
              total: l.amount,
              unit: si.unit,
            },
          });
        }
        await tx.payment.create({
          data: {
            saleId: returnSale.id,
            method: dto.refundMethod,
            amount: refundAmount,
            reference: returnNumber,
          },
        });

        const ret = await tx.saleReturn.create({
          data: {
            returnNumber,
            saleId: sale.id,
            returnSaleId: returnSale.id,
            reason: dto.reason,
            refundAmount,
            refundMethod: dto.refundMethod,
            createdById: user.id,
            items: {
              create: lines.map((l) => ({
                saleItemId: l.saleItem.id,
                productId: l.saleItem.productId,
                quantity: l.quantity,
                amount: l.amount,
              })),
            },
          },
        });

        // Restore stock
        if (sale.storeId) {
          for (const l of lines) {
            if (!l.saleItem.productId) continue;
            await tx.stockBalance.upsert({
              where: {
                productId_storeId: { productId: l.saleItem.productId, storeId: sale.storeId },
              },
              create: {
                productId: l.saleItem.productId,
                storeId: sale.storeId,
                quantity: l.quantity,
              },
              update: { quantity: { increment: l.quantity } },
            });
            await tx.stockMovement.create({
              data: {
                productId: l.saleItem.productId,
                storeId: sale.storeId,
                type: 'sale_return',
                quantity: l.quantity,
                reason: `Return ${returnNumber} for ${sale.invoiceNumber}`,
                referenceId: ret.id,
                createdById: user.id,
              },
            });
          }
        }

        // Credit refund reduces customer outstanding
        if (sale.customerId && dto.refundMethod === 'credit') {
          const customer = await tx.customer.findUnique({ where: { id: sale.customerId } });
          if (customer) {
            const next = Prisma.Decimal.max(
              0,
              new Prisma.Decimal(customer.outstandingBalance).sub(refundAmount),
            );
            await tx.customer.update({
              where: { id: customer.id },
              data: { outstandingBalance: next },
            });
            await tx.customerLedgerEntry.create({
              data: {
                customerId: customer.id,
                type: 'payment',
                amount: refundAmount,
                description: `Credit refund ${returnNumber} on ${sale.invoiceNumber}`,
                referenceId: ret.id,
                balanceAfter: next,
                createdById: user.id,
              },
            });
          }
        }

        // Mark original sale as fully returned when nothing remains
        const allReturned = sale.items.every((si) => {
          const retQty =
            (returnedMap.get(si.id) ?? 0) +
            lines.filter((l) => l.saleItem.id === si.id).reduce((s, l) => s + l.quantity, 0);
          return retQty >= Number(si.quantity) - 1e-9;
        });
        if (allReturned) {
          await tx.sale.update({ where: { id: sale.id }, data: { status: 'returned' } });
        }

        return tx.saleReturn.findUniqueOrThrow({
          where: { id: ret.id },
          include: { items: true, returnSale: true },
        });
      });

    try {
      return await run();
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        return run();
      }
      throw e;
    }
  }
}
