import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { paginate, PagedResult } from '../../common/dto/pagination.dto';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';
import { CompleteSaleDto, HoldBillDto, SalesQueryDto } from './dto/sales.dto';

const SALES_SORT: Record<string, string> = {
  createdAt: 'createdAt',
  invoiceNumber: 'invoiceNumber',
  grandTotal: 'grandTotal',
  status: 'status',
};

const r2 = (d: Prisma.Decimal) => d.toDecimalPlaces(2);

@Injectable()
export class SalesService {
  constructor(private readonly prisma: PrismaService) {}

  private genInvoiceNumber(): string {
    const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return `INV-${d}-${randomBytes(3).toString('hex').toUpperCase()}`;
  }

  async list(q: SalesQueryDto): Promise<PagedResult<unknown>> {
    const where: Prisma.SaleWhereInput = {};
    if (q.search) where.invoiceNumber = { contains: q.search, mode: 'insensitive' };
    if (q.from || q.to) {
      where.createdAt = {};
      if (q.from) where.createdAt.gte = new Date(q.from);
      if (q.to) where.createdAt.lte = new Date(q.to);
    }
    if (q.status) where.status = q.status;
    if (q.type) where.type = q.type;
    if (q.customerId) where.customerId = q.customerId;
    if (q.storeId) where.storeId = q.storeId;
    if (q.terminalId) where.terminalId = q.terminalId;
    if (q.cashierId) where.cashierId = q.cashierId;

    const orderBy = (
      q.sortBy && SALES_SORT[q.sortBy]
        ? { [SALES_SORT[q.sortBy]]: q.sortDir ?? 'desc' }
        : { createdAt: 'desc' }
    ) as Prisma.SaleOrderByWithRelationInput;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.sale.findMany({
        where,
        ...paginate(q.page, q.pageSize),
        orderBy,
        include: {
          items: true,
          payments: true,
          customer: { select: { id: true, name: true, phone: true } },
          cashier: { select: { id: true, name: true } },
        },
      }),
      this.prisma.sale.count({ where }),
    ]);
    return { items, total, page: q.page ?? 1, pageSize: q.pageSize ?? 20 };
  }

  async detail(id: string) {
    const sale = await this.prisma.sale.findUnique({
      where: { id },
      include: {
        items: { include: { product: { select: { id: true, sku: true } } } },
        payments: true,
        customer: true,
        cashier: { select: { id: true, name: true, email: true } },
        store: { select: { id: true, code: true, name: true } },
        terminal: { select: { id: true, code: true, name: true } },
        returns: { include: { items: true } },
      },
    });
    if (!sale) throw new NotFoundException('Sale not found');
    return sale;
  }

  async hold(dto: HoldBillDto, user: AuthUser) {
    return this.prisma.heldBill.create({
      data: {
        label: dto.label,
        payload: dto.payload as Prisma.InputJsonValue,
        customerId: dto.customerId,
        storeId: dto.storeId ?? user.storeId,
        terminalId: dto.terminalId,
        cashierId: user.id,
      },
    });
  }

  async listHeld() {
    return this.prisma.heldBill.findMany({
      where: { resumedAt: null },
      orderBy: { createdAt: 'asc' },
    });
  }

  async resumeHeld(id: string) {
    const bill = await this.prisma.heldBill.findUnique({ where: { id } });
    if (!bill) throw new NotFoundException('Held bill not found');
    if (bill.resumedAt) throw new BadRequestException('Held bill already resumed');
    return this.prisma.heldBill.update({
      where: { id },
      data: { resumedAt: new Date() },
    });
  }

  async deleteHeld(id: string) {
    const bill = await this.prisma.heldBill.findUnique({ where: { id } });
    if (!bill) throw new NotFoundException('Held bill not found');
    await this.prisma.heldBill.delete({ where: { id } });
    return { deleted: true };
  }

  /** Convert a display-unit quantity to the product's base stock unit. */
  private toBaseQty(qty: number, unit?: { code: string; kind: string } | null): number {
    if (!unit) return qty;
    if (unit.kind === 'weight') return unit.code === 'kg' ? qty * 1000 : qty; // g base
    if (unit.kind === 'volume') return unit.code === 'L' ? qty * 1000 : qty; // ml base
    return qty; // piece / pack
  }

  async complete(dto: CompleteSaleDto, user: AuthUser) {
    const storeId = dto.storeId ?? user.storeId;

    // ── Idempotency: a retried submission with the same clientRef returns the
    // original sale instead of creating a duplicate. ──────────────────────
    if (dto.clientRef) {
      const existing = await this.prisma.sale.findUnique({
        where: { clientRef: dto.clientRef },
        include: { items: true, payments: true, customer: true },
      });
      if (existing) return existing;
    }

    const productIds = dto.items.map((i) => i.productId).filter((x): x is string => !!x);
    const products = productIds.length
      ? await this.prisma.product.findMany({
          where: { id: { in: productIds } },
          include: {
            unit: { select: { code: true, kind: true } },
            taxProfile: { select: { cgstRate: true, sgstRate: true } },
          },
        })
      : [];
    const productMap = new Map(products.map((p) => [p.id, p]));

    // Price/discount override requires an explicit permission.
    const canOverride = user.permissionKeys.includes('sales:price_override');

    // Resolve authoritative prices server-side. Client-sent unitPrice/gstRate
    // are only honoured for non-catalogue lines or when the cashier holds the
    // price-override permission.
    const resolved = dto.items.map((i) => {
      const product = i.productId ? productMap.get(i.productId) : undefined;
      const override = Boolean(i.priceOverride) && canOverride;
      const unitPrice = product && !override ? Number(product.sellingPrice) : i.unitPrice;
      const gstRate =
        product && !override && product.taxProfile
          ? Number(product.taxProfile.cgstRate) + Number(product.taxProfile.sgstRate)
          : (i.gstRate ?? 0);
      return { input: i, product, unitPrice, gstRate };
    });

    // Compute line totals from resolved prices.
    let subtotal = new Prisma.Decimal(0);
    let taxTotal = new Prisma.Decimal(0);
    let discountTotal = new Prisma.Decimal(0);
    const lineItems = resolved.map((r) => {
      const gross = new Prisma.Decimal(r.input.quantity).mul(r.unitPrice);
      const discount = r2(new Prisma.Decimal(r.input.discount ?? 0));
      const net = r2(gross.sub(discount));
      const tax = r2(net.mul(new Prisma.Decimal(r.gstRate)).div(100));
      subtotal = subtotal.add(net);
      taxTotal = taxTotal.add(tax);
      discountTotal = discountTotal.add(discount);
      return { ...r, net, tax, discount, total: r2(net.add(tax)) };
    });
    const computedGrand = r2(subtotal.add(taxTotal));
    const grandTotal = new Prisma.Decimal(dto.grandTotal ?? computedGrand);
    const roundOff = r2(grandTotal.sub(computedGrand));

    // Validate stock for product-backed items (base units).
    if (storeId) {
      const insufficient: string[] = [];
      for (const li of lineItems) {
        const pid = li.input.productId;
        if (!pid) continue;
        const baseQty = this.toBaseQty(li.input.quantity, li.product?.unit);
        const balance = await this.prisma.stockBalance.findUnique({
          where: { productId_storeId: { productId: pid, storeId } },
        });
        const available = Number(balance?.quantity ?? 0);
        if (available < baseQty) {
          insufficient.push(
            `${li.input.productName} (available ${available}, requested ${baseQty})`,
          );
        }
      }
      if (insufficient.length) {
        throw new BadRequestException(`Insufficient stock: ${insufficient.join('; ')}`);
      }
    } else if (lineItems.some((li) => li.input.productId)) {
      throw new BadRequestException('storeId is required to decrement stock');
    }

    const paidNonCredit = dto.payments
      .filter((p) => p.method !== 'credit')
      .reduce((s, p) => s.add(new Prisma.Decimal(p.amount)), new Prisma.Decimal(0));
    const outstanding = Prisma.Decimal.max(0, grandTotal.sub(paidNonCredit));
    const hasCredit = dto.payments.some((p) => p.method === 'credit') || outstanding.gt(0);

    const run = () =>
      this.prisma.$transaction(async (tx) => {
        const invoiceNumber = this.genInvoiceNumber();
        const now = new Date();

        const sale = await tx.sale.create({
          data: {
            invoiceNumber,
            type: 'sale',
            status: 'completed',
            storeId: storeId ?? null,
            terminalId: dto.terminalId ?? null,
            customerId: dto.customerId ?? null,
            cashierId: user.id,
            subtotal: r2(subtotal),
            discountTotal: r2(new Prisma.Decimal(dto.discountTotal ?? discountTotal)),
            taxTotal: r2(new Prisma.Decimal(dto.taxTotal ?? taxTotal)),
            grandTotal,
            roundOff,
            notes: dto.notes,
            clientRef: dto.clientRef ?? null,
            discountReason: dto.discountReason ?? null,
            completedAt: now,
          },
        });

        for (const li of lineItems) {
          await tx.saleItem.create({
            data: {
              saleId: sale.id,
              productId: li.input.productId ?? null,
              productName: li.input.productName,
              sku: li.input.sku ?? null,
              quantity: li.input.quantity,
              unitPrice: li.unitPrice,
              discount: li.discount,
              gstRate: li.gstRate,
              total: li.total,
              unit: li.input.unit ?? null,
              weight: li.input.weight ?? null,
              discountReason: li.input.discountReason ?? null,
            },
          });
        }

        for (const p of dto.payments) {
          await tx.payment.create({
            data: { saleId: sale.id, method: p.method, amount: p.amount, reference: p.reference },
          });
        }

        if (storeId) {
          const cashPaid = dto.payments
            .filter((p) => p.method === 'cash')
            .reduce((s, p) => s.add(new Prisma.Decimal(p.amount)), new Prisma.Decimal(0));
          if (cashPaid.gt(0)) {
            await tx.cashMovement.create({
              data: {
                storeId,
                type: 'sale',
                amount: cashPaid,
                description: `Sale ${invoiceNumber}`,
                referenceId: sale.id,
                createdById: user.id,
              },
            });
          }
        }

        if (storeId) {
          for (const li of lineItems) {
            const pid = li.input.productId;
            if (!pid) continue;
            const product = li.product;
            const baseQty = this.toBaseQty(li.input.quantity, product?.unit);
            const balance = await tx.stockBalance.findUnique({
              where: { productId_storeId: { productId: pid, storeId } },
            });
            if (!balance) {
              throw new BadRequestException(
                `No stock balance for ${li.input.productName} at this store`,
              );
            }
            // Concurrency guard: only decrement when sufficient stock remains.
            const updated = await tx.stockBalance.updateMany({
              where: { id: balance.id, quantity: { gte: baseQty } },
              data: { quantity: { decrement: baseQty } },
            });
            if (updated.count === 0) {
              throw new BadRequestException(
                `Insufficient stock for ${li.input.productName} (concurrent sale)`,
              );
            }
            await tx.stockMovement.create({
              data: {
                productId: pid,
                storeId,
                type: 'sale',
                quantity: new Prisma.Decimal(baseQty).neg(),
                unitCost: product?.purchasePrice ?? null,
                reason: `Sale ${invoiceNumber}`,
                referenceId: sale.id,
                createdById: user.id,
              },
            });
          }
        }

        if (dto.customerId && hasCredit) {
          const customer = await tx.customer.findUnique({ where: { id: dto.customerId } });
          if (customer) {
            const newOutstanding = new Prisma.Decimal(customer.outstandingBalance).add(
              outstanding.gt(0) ? outstanding : 0,
            );
            await tx.customer.update({
              where: { id: customer.id },
              data: {
                totalPurchases: { increment: grandTotal },
                lastPurchaseAt: now,
                outstandingBalance: newOutstanding,
              },
            });
            if (outstanding.gt(0)) {
              await tx.customerLedgerEntry.create({
                data: {
                  customerId: customer.id,
                  type: 'credit',
                  amount: outstanding,
                  description: `Credit on ${invoiceNumber}`,
                  referenceId: sale.id,
                  balanceAfter: newOutstanding,
                  createdById: user.id,
                },
              });
            }
          }
        }

        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: 'sale.completed',
            entityType: 'Sale',
            entityId: sale.id,
            metadata: {
              invoiceNumber,
              grandTotal: grandTotal.toString(),
              items: lineItems.length,
              clientRef: dto.clientRef ?? null,
            },
          },
        });

        return tx.sale.findUniqueOrThrow({
          where: { id: sale.id },
          include: { items: true, payments: true, customer: true },
        });
      });

    try {
      return await run();
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        // Either an invoice-number collision (retry) or a duplicate clientRef
        // (return the already-created sale).
        if (dto.clientRef) {
          const dup = await this.prisma.sale.findUnique({
            where: { clientRef: dto.clientRef },
            include: { items: true, payments: true, customer: true },
          });
          if (dup) return dup;
        }
        return run();
      }
      throw e;
    }
  }

  async cancel(id: string, user: AuthUser) {
    const sale = await this.prisma.sale.findUnique({
      where: { id },
      include: { items: true, payments: true, returns: true },
    });
    if (!sale) throw new NotFoundException('Sale not found');
    if (sale.status !== 'completed') {
      throw new BadRequestException(`Sale is ${sale.status}, cannot cancel`);
    }
    if (sale.returns.length > 0) {
      throw new BadRequestException('Sale has returns; cannot cancel');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.sale.update({ where: { id }, data: { status: 'cancelled' } });
      await tx.cashMovement.deleteMany({ where: { referenceId: sale.id, type: 'sale' } });

      if (sale.storeId) {
        for (const item of sale.items) {
          if (!item.productId) continue;
          await tx.stockBalance.upsert({
            where: { productId_storeId: { productId: item.productId, storeId: sale.storeId } },
            create: { productId: item.productId, storeId: sale.storeId, quantity: item.quantity },
            update: { quantity: { increment: item.quantity } },
          });
          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              storeId: sale.storeId,
              type: 'sale',
              quantity: item.quantity,
              reason: `Cancel ${sale.invoiceNumber}`,
              referenceId: sale.id,
              createdById: user.id,
            },
          });
        }
      }

      if (sale.customerId) {
        const nonCreditPaid = sale.payments
          .filter((p) => p.method !== 'credit')
          .reduce((s, p) => s.add(new Prisma.Decimal(p.amount)), new Prisma.Decimal(0));
        const outstanding = Prisma.Decimal.max(
          0,
          new Prisma.Decimal(sale.grandTotal).sub(nonCreditPaid),
        );
        if (outstanding.gt(0)) {
          const customer = await tx.customer.findUnique({ where: { id: sale.customerId } });
          if (customer) {
            const newOutstanding = Prisma.Decimal.max(
              0,
              new Prisma.Decimal(customer.outstandingBalance).sub(outstanding),
            );
            await tx.customer.update({
              where: { id: customer.id },
              data: { outstandingBalance: newOutstanding },
            });
            await tx.customerLedgerEntry.create({
              data: {
                customerId: customer.id,
                type: 'payment',
                amount: outstanding,
                description: `Reversal of credit on cancel ${sale.invoiceNumber}`,
                referenceId: sale.id,
                balanceAfter: newOutstanding,
                createdById: user.id,
              },
            });
          }
        }
      }

      return tx.sale.findUniqueOrThrow({ where: { id }, include: { items: true, payments: true } });
    });
  }
}
