import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InvoiceType, PoStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { paginate, PagedResult } from '../../common/dto/pagination.dto';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';
import {
  CreatePurchaseOrderDto,
  CreatePurchaseReturnDto,
  PurchaseInvoiceQueryDto,
  PurchaseOrderQueryDto,
  PurchaseReturnQueryDto,
  ReceiveOrderDto,
  UpdatePurchaseOrderDto,
} from './dto/purchases.dto';

const stamp = () =>
  `${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
const poNumber = () => `PO-${stamp()}`;
const pinvNumber = () => `PINV-${stamp()}`;
const prNumber = () => `PRTN-${stamp()}`;
const n = (v: Prisma.Decimal | number | string | null | undefined) => Number(v ?? 0);

@Injectable()
export class PurchasesService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Purchase orders ────────────────────────────────────────────────────

  async listOrders(q: PurchaseOrderQueryDto): Promise<PagedResult<unknown>> {
    const where: Prisma.PurchaseOrderWhereInput = {
      ...(q.status && { status: q.status }),
      ...(q.supplierId && { supplierId: q.supplierId }),
      ...(q.storeId && { storeId: q.storeId }),
      ...(q.search && { poNumber: { contains: q.search, mode: 'insensitive' } }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.purchaseOrder.findMany({
        where,
        ...paginate(q.page, q.pageSize),
        orderBy: { createdAt: 'desc' },
        include: {
          supplier: { select: { id: true, name: true, supplierCode: true } },
          items: { include: { product: { select: { id: true, name: true, sku: true } } } },
        },
      }),
      this.prisma.purchaseOrder.count({ where }),
    ]);
    return { items, total, page: q.page ?? 1, pageSize: q.pageSize ?? 20 };
  }

  async getOrder(id: string) {
    const order = await this.prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        supplier: true,
        items: { include: { product: { select: { id: true, name: true, sku: true } } } },
        invoices: {
          select: { id: true, invoiceNumber: true, type: true, status: true, grandTotal: true },
        },
      },
    });
    if (!order) throw new NotFoundException('Purchase order not found');
    return order;
  }

  async createOrder(dto: CreatePurchaseOrderDto, user?: AuthUser) {
    const subtotal = dto.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.purchaseOrder.create({
        data: {
          poNumber: poNumber(),
          supplierId: dto.supplierId,
          storeId: dto.storeId,
          expectedAt: dto.expectedAt ? new Date(dto.expectedAt) : undefined,
          notes: dto.notes,
          subtotal,
          taxTotal: 0,
          grandTotal: subtotal,
          createdById: user?.id,
        },
      });
      await tx.purchaseOrderItem.createMany({
        data: dto.items.map((i) => ({
          orderId: order.id,
          productId: i.productId,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
        })),
      });
      return tx.purchaseOrder.findUniqueOrThrow({
        where: { id: order.id },
        include: { items: true, supplier: { select: { id: true, name: true } } },
      });
    });
  }

  async updateOrder(id: string, dto: UpdatePurchaseOrderDto) {
    const order = await this.getOrder(id);
    if (order.status !== PoStatus.draft) {
      throw new BadRequestException('Only draft purchase orders can be edited');
    }
    const data: Prisma.PurchaseOrderUncheckedUpdateInput = {
      ...(dto.supplierId && { supplierId: dto.supplierId }),
      ...(dto.storeId !== undefined && { storeId: dto.storeId }),
      ...(dto.expectedAt !== undefined && {
        expectedAt: dto.expectedAt ? new Date(dto.expectedAt) : null,
      }),
      ...(dto.notes !== undefined && { notes: dto.notes }),
    };
    if (dto.items) {
      const subtotal = dto.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
      data.subtotal = subtotal;
      data.taxTotal = 0;
      data.grandTotal = subtotal;
    }
    return this.prisma.$transaction(async (tx) => {
      if (dto.items) {
        await tx.purchaseOrderItem.deleteMany({ where: { orderId: id } });
        await tx.purchaseOrderItem.createMany({
          data: dto.items!.map((i) => ({
            orderId: id,
            productId: i.productId,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
          })),
        });
      }
      return tx.purchaseOrder.update({
        where: { id },
        data,
        include: {
          items: { include: { product: { select: { id: true, name: true, sku: true } } } },
        },
      });
    });
  }

  async sendOrder(id: string) {
    const order = await this.getOrder(id);
    if (order.status === PoStatus.cancelled || order.status === PoStatus.received) {
      throw new BadRequestException(`Cannot send order in status ${order.status}`);
    }
    return this.prisma.purchaseOrder.update({
      where: { id },
      data: { status: PoStatus.sent },
    });
  }

  async cancelOrder(id: string) {
    const order = await this.getOrder(id);
    if (order.status !== PoStatus.draft && order.status !== PoStatus.sent) {
      throw new BadRequestException(`Cannot cancel order in status ${order.status}`);
    }
    return this.prisma.purchaseOrder.update({
      where: { id },
      data: { status: PoStatus.cancelled },
    });
  }

  async receiveOrder(id: string, dto: ReceiveOrderDto, user?: AuthUser) {
    const order = await this.prisma.purchaseOrder.findUnique({
      where: { id },
      include: { items: true, supplier: true },
    });
    if (!order) throw new NotFoundException('Purchase order not found');
    if (order.status === PoStatus.received || order.status === PoStatus.cancelled) {
      throw new BadRequestException(`Cannot receive order in status ${order.status}`);
    }

    const byProduct = new Map(order.items.map((i) => [i.productId, i]));
    const requests: { productId: string; quantity?: number }[] =
      dto.items ?? order.items.map((i) => ({ productId: i.productId }));
    const lines: { item: (typeof order.items)[number]; qty: number }[] = [];
    for (const r of requests) {
      const item = byProduct.get(r.productId);
      if (!item) throw new BadRequestException(`Product ${r.productId} is not part of this order`);
      const remaining = n(item.quantity) - n(item.receivedQty);
      const qty = r.quantity ?? remaining;
      if (qty <= 0)
        throw new BadRequestException(`Quantity must be positive for product ${r.productId}`);
      if (qty > remaining + 1e-9) {
        throw new BadRequestException(
          `Quantity exceeds remaining (${remaining}) for product ${r.productId}`,
        );
      }
      lines.push({ item, qty });
    }
    if (lines.length === 0) throw new BadRequestException('Nothing to receive');

    const storeId = order.storeId ?? order.supplier.storeId ?? user?.storeId ?? undefined;
    if (!storeId) throw new BadRequestException('storeId is required to receive stock');

    const subtotal = lines.reduce((s, l) => s + l.qty * n(l.item.unitPrice), 0);

    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.purchaseInvoice.create({
        data: {
          invoiceNumber: pinvNumber(),
          type: InvoiceType.purchase,
          status: 'completed',
          purchaseOrderId: order.id,
          supplierId: order.supplierId,
          storeId,
          subtotal,
          taxTotal: 0,
          grandTotal: subtotal,
          completedAt: new Date(),
        },
      });
      await tx.purchaseItem.createMany({
        data: lines.map((l) => ({
          invoiceId: invoice.id,
          productId: l.item.productId,
          quantity: l.qty,
          unitPrice: n(l.item.unitPrice),
          total: l.qty * n(l.item.unitPrice),
        })),
      });

      const received = new Map<string, number>();
      for (const l of lines) {
        const newQty = n(l.item.receivedQty) + l.qty;
        received.set(l.item.id, newQty);
        await tx.purchaseOrderItem.update({
          where: { id: l.item.id },
          data: { receivedQty: newQty },
        });
      }
      const allReceived = order.items.every(
        (i) => (received.get(i.id) ?? n(i.receivedQty)) >= n(i.quantity) - 1e-9,
      );
      await tx.purchaseOrder.update({
        where: { id: order.id },
        data: { status: allReceived ? PoStatus.received : PoStatus.partial },
      });

      for (const l of lines) {
        await tx.stockBalance.upsert({
          where: { productId_storeId: { productId: l.item.productId, storeId } },
          create: { productId: l.item.productId, storeId, quantity: l.qty },
          update: { quantity: { increment: l.qty } },
        });
        await tx.stockMovement.create({
          data: {
            productId: l.item.productId,
            storeId,
            type: 'purchase',
            quantity: l.qty,
            unitCost: n(l.item.unitPrice),
            reason: `PO ${order.poNumber}`,
            referenceId: invoice.id,
            createdById: user?.id,
          },
        });
      }

      const supplier = await tx.supplier.findUniqueOrThrow({ where: { id: order.supplierId } });
      const balanceAfter = n(supplier.outstandingBalance) + subtotal;
      await tx.supplier.update({
        where: { id: order.supplierId },
        data: {
          totalPurchases: { increment: subtotal },
          outstandingBalance: { increment: subtotal },
          lastPurchaseAt: new Date(),
        },
      });
      await tx.supplierLedgerEntry.create({
        data: {
          supplierId: order.supplierId,
          type: 'credit',
          amount: subtotal,
          description: `Purchase ${order.poNumber} / ${invoice.invoiceNumber}`,
          referenceId: invoice.id,
          balanceAfter,
          createdById: user?.id,
        },
      });

      return tx.purchaseInvoice.findUniqueOrThrow({
        where: { id: invoice.id },
        include: { items: true, supplier: { select: { id: true, name: true } } },
      });
    });
  }

  // ─── Purchase invoices ──────────────────────────────────────────────────

  async listInvoices(q: PurchaseInvoiceQueryDto): Promise<PagedResult<unknown>> {
    const where: Prisma.PurchaseInvoiceWhereInput = {
      ...(q.type && { type: q.type }),
      ...(q.supplierId && { supplierId: q.supplierId }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.purchaseInvoice.findMany({
        where,
        ...paginate(q.page, q.pageSize),
        orderBy: { createdAt: 'desc' },
        include: {
          supplier: { select: { id: true, name: true, supplierCode: true } },
          items: { include: { product: { select: { id: true, name: true, sku: true } } } },
          purchaseOrder: { select: { id: true, poNumber: true } },
        },
      }),
      this.prisma.purchaseInvoice.count({ where }),
    ]);
    return { items, total, page: q.page ?? 1, pageSize: q.pageSize ?? 20 };
  }

  async getInvoice(id: string) {
    const invoice = await this.prisma.purchaseInvoice.findUnique({
      where: { id },
      include: {
        supplier: true,
        items: { include: { product: { select: { id: true, name: true, sku: true } } } },
        purchaseOrder: { select: { id: true, poNumber: true, status: true } },
        returns: { select: { id: true, returnNumber: true, refundAmount: true, createdAt: true } },
        returnOf: { select: { id: true, returnNumber: true } },
      },
    });
    if (!invoice) throw new NotFoundException('Purchase invoice not found');
    return invoice;
  }

  // ─── Purchase returns ───────────────────────────────────────────────────

  async listReturns(q: PurchaseReturnQueryDto): Promise<PagedResult<unknown>> {
    const where: Prisma.PurchaseReturnWhereInput = {
      ...(q.purchaseInvoiceId && { purchaseInvoiceId: q.purchaseInvoiceId }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.purchaseReturn.findMany({
        where,
        ...paginate(q.page, q.pageSize),
        orderBy: { createdAt: 'desc' },
        include: {
          purchaseInvoice: {
            include: { supplier: { select: { id: true, name: true, supplierCode: true } } },
          },
          returnInvoice: { select: { id: true, invoiceNumber: true, grandTotal: true } },
          items: true,
        },
      }),
      this.prisma.purchaseReturn.count({ where }),
    ]);
    return { items, total, page: q.page ?? 1, pageSize: q.pageSize ?? 20 };
  }

  async createReturn(dto: CreatePurchaseReturnDto, user?: AuthUser) {
    const invoice = await this.prisma.purchaseInvoice.findUnique({
      where: { id: dto.purchaseInvoiceId },
      include: { items: true, supplier: true },
    });
    if (!invoice) throw new NotFoundException('Purchase invoice not found');
    if (invoice.type !== InvoiceType.purchase) {
      throw new BadRequestException('Can only return items from a purchase invoice');
    }
    const byItem = new Map(invoice.items.map((i) => [i.id, i]));
    const lines: { pi: (typeof invoice.items)[number]; qty: number; amount: number }[] = [];
    for (const r of dto.items) {
      const pi = byItem.get(r.purchaseItemId);
      if (!pi)
        throw new BadRequestException(`Purchase item ${r.purchaseItemId} not found on invoice`);
      const qty = r.quantity;
      if (qty <= 0) throw new BadRequestException('Return quantity must be positive');
      if (qty > n(pi.quantity) + 1e-9) {
        throw new BadRequestException(
          `Return quantity exceeds purchased quantity for item ${r.purchaseItemId}`,
        );
      }
      lines.push({ pi, qty, amount: qty * n(pi.unitPrice) });
    }
    const refundAmount = lines.reduce((s, l) => s + l.amount, 0);
    const storeId = invoice.storeId ?? invoice.supplier.storeId ?? undefined;

    return this.prisma.$transaction(async (tx) => {
      const ret = await tx.purchaseReturn.create({
        data: {
          returnNumber: prNumber(),
          purchaseInvoiceId: invoice.id,
          reason: dto.reason,
          refundAmount,
          createdById: user?.id,
        },
      });
      await tx.purchaseReturnItem.createMany({
        data: lines.map((l) => ({
          returnId: ret.id,
          purchaseItemId: l.pi.id,
          productId: l.pi.productId,
          quantity: l.qty,
          amount: l.amount,
        })),
      });

      const retInvoice = await tx.purchaseInvoice.create({
        data: {
          invoiceNumber: pinvNumber(),
          type: InvoiceType.purchase_return,
          status: 'completed',
          supplierId: invoice.supplierId,
          storeId: invoice.storeId,
          subtotal: refundAmount,
          taxTotal: 0,
          grandTotal: refundAmount,
          notes: `Return for ${invoice.invoiceNumber}${dto.reason ? ` — ${dto.reason}` : ''}`,
          completedAt: new Date(),
        },
      });
      await tx.purchaseReturn.update({
        where: { id: ret.id },
        data: { returnInvoiceId: retInvoice.id },
      });

      if (storeId) {
        for (const l of lines) {
          await tx.stockBalance.upsert({
            where: { productId_storeId: { productId: l.pi.productId, storeId } },
            create: { productId: l.pi.productId, storeId, quantity: -l.qty },
            update: { quantity: { decrement: l.qty } },
          });
          await tx.stockMovement.create({
            data: {
              productId: l.pi.productId,
              storeId,
              type: 'adjustment',
              quantity: -l.qty,
              unitCost: n(l.pi.unitPrice),
              reason: 'purchase_return',
              referenceId: ret.id,
              createdById: user?.id,
            },
          });
        }
      }

      const supplier = await tx.supplier.findUniqueOrThrow({ where: { id: invoice.supplierId } });
      const balanceAfter = n(supplier.outstandingBalance) - refundAmount;
      await tx.supplier.update({
        where: { id: invoice.supplierId },
        data: {
          totalPurchases: { decrement: refundAmount },
          outstandingBalance: { decrement: refundAmount },
        },
      });
      await tx.supplierLedgerEntry.create({
        data: {
          supplierId: invoice.supplierId,
          type: 'payment',
          amount: refundAmount,
          description: `Purchase return ${ret.returnNumber} against ${invoice.invoiceNumber}`,
          referenceId: ret.id,
          balanceAfter,
          createdById: user?.id,
        },
      });

      return tx.purchaseReturn.findUniqueOrThrow({
        where: { id: ret.id },
        include: { items: true, returnInvoice: true },
      });
    });
  }
}
