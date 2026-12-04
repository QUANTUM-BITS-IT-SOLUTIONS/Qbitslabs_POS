import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ProductStatus, StockMovementType, TransferStatus } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { paginate, PagedResult } from '../../common/dto/pagination.dto';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';
import {
  AdjustmentDto,
  CompleteStockCountDto,
  CreateStockCountDto,
  CreateTransferDto,
  DamagedExpiredDto,
  InventoryQueryDto,
  LedgerQueryDto,
  StockCountQueryDto,
  SupplierReturnDto,
  TransfersQueryDto,
} from './dto/inventory.dto';

const OVERVIEW_SORT: Record<string, string> = {
  name: 'name',
  sku: 'sku',
  createdAt: 'createdAt',
  sellingPrice: 'sellingPrice',
  purchasePrice: 'purchasePrice',
  status: 'status',
};

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  private genNumber(prefix: string): string {
    const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return `${prefix}-${d}-${randomBytes(3).toString('hex').toUpperCase()}`;
  }

  async overview(q: InventoryQueryDto): Promise<PagedResult<unknown>> {
    const where: Prisma.ProductWhereInput = { isArchived: false };
    if (q.search) {
      where.OR = [
        { name: { contains: q.search, mode: 'insensitive' } },
        { sku: { contains: q.search, mode: 'insensitive' } },
      ];
    }
    if (q.categoryId) where.categoryId = q.categoryId;
    if (q.status) where.status = q.status as ProductStatus;

    const orderBy = (
      q.sortBy && OVERVIEW_SORT[q.sortBy]
        ? { [OVERVIEW_SORT[q.sortBy]]: q.sortDir ?? 'desc' }
        : { createdAt: 'desc' }
    ) as Prisma.ProductOrderByWithRelationInput;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        ...paginate(q.page, q.pageSize),
        orderBy,
        include: {
          category: { select: { id: true, name: true } },
          brand: { select: { id: true, name: true } },
          unit: { select: { id: true, code: true, name: true, kind: true, isBase: true } },
          stockBalances: q.storeId ? { where: { storeId: q.storeId } } : true,
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items: items.map((p) => {
        const qty = p.stockBalances.reduce((s, b) => s + Number(b.quantity), 0);
        const { stockBalances, ...rest } = p;
        return { ...rest, stockQty: qty, storeId: q.storeId ?? null };
      }),
      total,
      page: q.page ?? 1,
      pageSize: q.pageSize ?? 20,
    };
  }

  async ledger(q: LedgerQueryDto): Promise<PagedResult<unknown>> {
    const where: Prisma.StockMovementWhereInput = {};
    if (q.productId) where.productId = q.productId;
    if (q.type) where.type = q.type as StockMovementType;
    if (q.storeId) where.storeId = q.storeId;
    if (q.from || q.to) {
      where.createdAt = {};
      if (q.from) where.createdAt.gte = new Date(q.from);
      if (q.to) where.createdAt.lte = new Date(q.to);
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.stockMovement.findMany({
        where,
        ...paginate(q.page, q.pageSize),
        orderBy: { createdAt: 'desc' },
        include: {
          product: { select: { id: true, name: true, sku: true } },
        },
      }),
      this.prisma.stockMovement.count({ where }),
    ]);
    return { items, total, page: q.page ?? 1, pageSize: q.pageSize ?? 20 };
  }

  async lowStock(): Promise<unknown[]> {
    const grouped = await this.prisma.stockBalance.groupBy({
      by: ['productId'],
      _sum: { quantity: true },
    });
    const totals = new Map(grouped.map((g) => [g.productId, Number(g._sum.quantity ?? 0)]));
    const ids = [...totals.keys()];

    const products = await this.prisma.product.findMany({
      where: {
        isArchived: false,
        status: { not: 'inactive' as ProductStatus },
        OR: [{ id: { in: ids } }, { minStock: { gt: 0 } }],
      },
      include: {
        category: { select: { id: true, name: true } },
        unit: { select: { id: true, code: true, name: true, kind: true } },
      },
      orderBy: { name: 'asc' },
    });

    return products
      .map((p) => ({
        ...p,
        stockQty: totals.get(p.id) ?? 0,
        minStock: Number(p.minStock),
      }))
      .filter((p) => p.stockQty <= p.minStock);
  }

  async valuation(): Promise<unknown> {
    const grouped = await this.prisma.stockBalance.groupBy({
      by: ['productId'],
      _sum: { quantity: true },
    });
    const totals = new Map(grouped.map((g) => [g.productId, Number(g._sum.quantity ?? 0)]));
    const ids = [...totals.keys()];
    if (ids.length === 0) return { totalValue: 0, totalCost: 0, items: [] };

    const products = await this.prisma.product.findMany({
      where: { id: { in: ids }, isArchived: false },
      include: { unit: { select: { id: true, code: true, name: true } } },
    });

    let totalValue = new Prisma.Decimal(0);
    let totalCost = new Prisma.Decimal(0);
    const items = products.map((p) => {
      const qty = new Prisma.Decimal(totals.get(p.id) ?? 0);
      const cost = qty.mul(p.purchasePrice);
      const value = qty.mul(p.sellingPrice);
      totalCost = totalCost.add(cost);
      totalValue = totalValue.add(value);
      return {
        productId: p.id,
        sku: p.sku,
        name: p.name,
        unit: p.unit,
        quantity: Number(qty),
        purchasePrice: Number(p.purchasePrice),
        sellingPrice: Number(p.sellingPrice),
        costValue: Number(cost.toDecimalPlaces(2)),
        sellValue: Number(value.toDecimalPlaces(2)),
      };
    });

    return {
      totalValue: Number(totalValue.toDecimalPlaces(2)),
      totalCost: Number(totalCost.toDecimalPlaces(2)),
      items,
    };
  }

  async createAdjustment(dto: AdjustmentDto, user: AuthUser) {
    const storeId = dto.storeId ?? user.storeId;
    if (!storeId) throw new BadRequestException('storeId is required');
    if (dto.quantity === 0) throw new BadRequestException('quantity must be non-zero');

    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
    if (!product || product.isArchived) throw new NotFoundException('Product not found');

    return this.prisma.$transaction(async (tx) => {
      const balance = await tx.stockBalance.findUnique({
        where: { productId_storeId: { productId: dto.productId, storeId } },
      });
      const current = Number(balance?.quantity ?? 0);
      const next = current + dto.quantity;
      if (next < 0) {
        throw new BadRequestException(
          `Insufficient stock for ${product.name}: available ${current}, requested delta ${dto.quantity}`,
        );
      }

      const upserted = await tx.stockBalance.upsert({
        where: { productId_storeId: { productId: dto.productId, storeId } },
        create: { productId: dto.productId, storeId, quantity: dto.quantity },
        update: { quantity: { increment: dto.quantity } },
      });
      const movement = await tx.stockMovement.create({
        data: {
          productId: dto.productId,
          storeId,
          type: 'adjustment',
          quantity: dto.quantity,
          reason: dto.reason,
          createdById: user.id,
        },
      });
      const adjustment = await tx.stockAdjustment.create({
        data: {
          productId: dto.productId,
          storeId,
          quantity: dto.quantity,
          reason: dto.reason,
          referenceId: movement.id,
          createdById: user.id,
        },
      });
      return { balance: upserted, movement, adjustment };
    });
  }

  async listTransfers(q: TransfersQueryDto): Promise<PagedResult<unknown>> {
    const where: Prisma.StockTransferWhereInput = {};
    if (q.status) where.status = q.status as TransferStatus;
    if (q.storeId) where.OR = [{ fromStoreId: q.storeId }, { toStoreId: q.storeId }];

    const [items, total] = await this.prisma.$transaction([
      this.prisma.stockTransfer.findMany({
        where,
        ...paginate(q.page, q.pageSize),
        orderBy: { createdAt: 'desc' },
        include: {
          fromStore: { select: { id: true, code: true, name: true } },
          toStore: { select: { id: true, code: true, name: true } },
          items: {
            include: {
              product: {
                select: { id: true, name: true, sku: true, unit: { select: { code: true } } },
              },
            },
          },
        },
      }),
      this.prisma.stockTransfer.count({ where }),
    ]);
    return { items, total, page: q.page ?? 1, pageSize: q.pageSize ?? 20 };
  }

  async createTransfer(dto: CreateTransferDto, user: AuthUser) {
    if (dto.fromStoreId === dto.toStoreId) {
      throw new BadRequestException('fromStoreId and toStoreId must differ');
    }
    const productIds = [...new Set(dto.items.map((i) => i.productId))];
    const found = await this.prisma.product.count({ where: { id: { in: productIds } } });
    if (found !== productIds.length) throw new BadRequestException('Unknown product in items');

    return this.prisma.stockTransfer.create({
      data: {
        transferNumber: this.genNumber('TRF'),
        fromStoreId: dto.fromStoreId,
        toStoreId: dto.toStoreId,
        notes: dto.notes,
        createdById: user.id,
        items: {
          create: dto.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        },
      },
      include: { items: true, fromStore: true, toStore: true },
    });
  }

  async dispatchTransfer(id: string, user: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const transfer = await tx.stockTransfer.findUnique({
        where: { id },
        include: { items: { include: { product: { select: { name: true } } } } },
      });
      if (!transfer) throw new NotFoundException('Transfer not found');
      if (transfer.status !== 'pending') {
        throw new BadRequestException(`Transfer is ${transfer.status}, cannot dispatch`);
      }

      for (const item of transfer.items) {
        const balance = await tx.stockBalance.findUnique({
          where: {
            productId_storeId: { productId: item.productId, storeId: transfer.fromStoreId },
          },
        });
        const available = Number(balance?.quantity ?? 0);
        if (available < Number(item.quantity)) {
          throw new BadRequestException(
            `Insufficient stock for ${item.product.name} at source store: available ${available}, requested ${Number(item.quantity)}`,
          );
        }
        await tx.stockBalance.update({
          where: { id: balance!.id },
          data: { quantity: { decrement: item.quantity } },
        });
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            storeId: transfer.fromStoreId,
            type: 'transfer_out',
            quantity: item.quantity.neg(),
            reason: `Transfer ${transfer.transferNumber}`,
            referenceId: transfer.id,
            createdById: user.id,
          },
        });
      }

      return tx.stockTransfer.update({
        where: { id },
        data: { status: 'in_transit', dispatchedAt: new Date() },
        include: { items: true },
      });
    });
  }

  async receiveTransfer(id: string, user: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const transfer = await tx.stockTransfer.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!transfer) throw new NotFoundException('Transfer not found');
      if (transfer.status !== 'in_transit') {
        throw new BadRequestException(`Transfer is ${transfer.status}, cannot receive`);
      }

      for (const item of transfer.items) {
        await tx.stockBalance.upsert({
          where: {
            productId_storeId: { productId: item.productId, storeId: transfer.toStoreId },
          },
          create: {
            productId: item.productId,
            storeId: transfer.toStoreId,
            quantity: item.quantity,
          },
          update: { quantity: { increment: item.quantity } },
        });
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            storeId: transfer.toStoreId,
            type: 'transfer_in',
            quantity: item.quantity,
            reason: `Transfer ${transfer.transferNumber}`,
            referenceId: transfer.id,
            createdById: user.id,
          },
        });
      }

      return tx.stockTransfer.update({
        where: { id },
        data: { status: 'received', receivedAt: new Date() },
        include: { items: true },
      });
    });
  }

  // ── Stock counts ──────────────────────────────────────────────────────

  async listStockCounts(q: StockCountQueryDto): Promise<PagedResult<unknown>> {
    const where: Prisma.StockCountWhereInput = {};
    if (q.storeId) where.storeId = q.storeId;
    if (q.status) where.status = q.status;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.stockCount.findMany({
        where,
        ...paginate(q.page, q.pageSize),
        orderBy: { createdAt: 'desc' },
        include: {
          store: { select: { id: true, code: true, name: true } },
          _count: { select: { items: true } },
        },
      }),
      this.prisma.stockCount.count({ where }),
    ]);
    return { items, total, page: q.page ?? 1, pageSize: q.pageSize ?? 20 };
  }

  async getStockCount(id: string) {
    const count = await this.prisma.stockCount.findUnique({
      where: { id },
      include: {
        store: { select: { id: true, code: true, name: true } },
        items: {
          include: {
            product: {
              select: {
                id: true,
                sku: true,
                name: true,
                unit: { select: { code: true, name: true } },
              },
            },
          },
          orderBy: { product: { name: 'asc' } },
        },
      },
    });
    if (!count) throw new NotFoundException('Stock count not found');
    return count;
  }

  async createStockCount(dto: CreateStockCountDto, user: AuthUser) {
    const storeId = dto.storeId ?? user.storeId;
    if (!storeId) throw new BadRequestException('storeId is required');

    // Snapshot current stock for all active products at this store.
    const balances = await this.prisma.stockBalance.findMany({
      where: { storeId },
      include: { product: { select: { id: true, isArchived: true, status: true } } },
    });
    const items = balances
      .filter((b) => !b.product.isArchived && b.product.status !== 'inactive')
      .map((b) => ({
        productId: b.productId,
        systemQty: b.quantity,
      }));

    // Merge any explicitly provided counted quantities.
    const provided = new Map((dto.items ?? []).map((i) => [i.productId, i.countedQty]));
    for (const item of items) {
      const counted = provided.get(item.productId);
      if (counted !== undefined) {
        (item as { countedQty?: number }).countedQty = counted;
      }
    }

    return this.prisma.stockCount.create({
      data: {
        storeId,
        notes: dto.notes,
        status: 'in_progress',
        createdById: user.id,
        items: {
          create: items.map((i) => ({
            productId: i.productId,
            systemQty: i.systemQty,
            countedQty: (i as { countedQty?: number }).countedQty ?? null,
          })),
        },
      },
      include: { items: true },
    });
  }

  async updateStockCountItem(countId: string, productId: string, countedQty: number) {
    const item = await this.prisma.stockCountItem.findFirst({
      where: { countId, productId },
    });
    if (!item) throw new NotFoundException('Stock count item not found');
    const variance = new Prisma.Decimal(countedQty).sub(item.systemQty);
    return this.prisma.stockCountItem.update({
      where: { id: item.id },
      data: { countedQty, variance },
    });
  }

  async completeStockCount(id: string, dto: CompleteStockCountDto, user: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const count = await tx.stockCount.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!count) throw new NotFoundException('Stock count not found');
      if (count.status === 'completed') throw new BadRequestException('Stock count already completed');
      if (count.status === 'cancelled') throw new BadRequestException('Stock count was cancelled');

      const itemMap = new Map(count.items.map((i) => [i.productId, i]));
      const movements: { productId: string; delta: Prisma.Decimal }[] = [];

      for (const input of dto.items) {
        const item = itemMap.get(input.productId);
        if (!item) continue;
        const variance = new Prisma.Decimal(input.countedQty).sub(item.systemQty);
        if (!variance.isZero()) {
          movements.push({ productId: input.productId, delta: variance });
        }
        await tx.stockCountItem.update({
          where: { id: item.id },
          data: { countedQty: input.countedQty, variance },
        });
      }

      // Apply variances as stock_count movements.
      for (const m of movements) {
        const balance = await tx.stockBalance.findUnique({
          where: { productId_storeId: { productId: m.productId, storeId: count.storeId } },
        });
        const current = new Prisma.Decimal(balance?.quantity ?? 0);
        const next = current.add(m.delta);
        if (next.lt(0)) {
          throw new BadRequestException(
            `Stock count variance would make stock negative for product ${m.productId}`,
          );
        }
        await tx.stockBalance.upsert({
          where: { productId_storeId: { productId: m.productId, storeId: count.storeId } },
          create: { productId: m.productId, storeId: count.storeId, quantity: next },
          update: { quantity: next },
        });
        await tx.stockMovement.create({
          data: {
            productId: m.productId,
            storeId: count.storeId,
            type: 'stock_count',
            quantity: m.delta,
            reason: `Stock count ${count.id}`,
            referenceId: count.id,
            createdById: user.id,
          },
        });
      }

      return tx.stockCount.update({
        where: { id },
        data: { status: 'completed', completedAt: new Date() },
        include: { items: { include: { product: { select: { id: true, name: true, sku: true } } } } },
      });
    });
  }

  async cancelStockCount(id: string) {
    const count = await this.prisma.stockCount.findUnique({ where: { id } });
    if (!count) throw new NotFoundException('Stock count not found');
    if (count.status === 'completed') throw new BadRequestException('Cannot cancel completed stock count');
    return this.prisma.stockCount.update({
      where: { id },
      data: { status: 'cancelled' },
    });
  }

  // ── Damaged / expired write-offs ──────────────────────────────────────

  async writeOff(dto: DamagedExpiredDto, user: AuthUser) {
    const storeId = dto.storeId ?? user.storeId;
    if (!storeId) throw new BadRequestException('storeId is required');
    const type = dto.type === 'damaged' ? 'damaged' : 'expired';

    return this.prisma.$transaction(async (tx) => {
      const balance = await tx.stockBalance.findUnique({
        where: { productId_storeId: { productId: dto.productId, storeId } },
      });
      const current = new Prisma.Decimal(balance?.quantity ?? 0);
      const delta = new Prisma.Decimal(dto.quantity).neg();
      const next = current.add(delta);
      if (next.lt(0)) {
        throw new BadRequestException('Insufficient stock for write-off');
      }
      await tx.stockBalance.update({
        where: { id: balance!.id },
        data: { quantity: next },
      });
      const movement = await tx.stockMovement.create({
        data: {
          productId: dto.productId,
          storeId,
          type: type as StockMovementType,
          quantity: delta,
          reason: dto.reason,
          createdById: user.id,
        },
      });
      return { movement, newQty: next };
    });
  }

  // ── Supplier returns ──────────────────────────────────────────────────

  async supplierReturn(dto: SupplierReturnDto, user: AuthUser) {
    const storeId = dto.storeId ?? user.storeId;
    if (!storeId) throw new BadRequestException('storeId is required');

    return this.prisma.$transaction(async (tx) => {
      const balance = await tx.stockBalance.findUnique({
        where: { productId_storeId: { productId: dto.productId, storeId } },
      });
      const current = new Prisma.Decimal(balance?.quantity ?? 0);
      const delta = new Prisma.Decimal(dto.quantity).neg();
      const next = current.add(delta);
      if (next.lt(0)) {
        throw new BadRequestException('Insufficient stock for supplier return');
      }
      await tx.stockBalance.update({
        where: { id: balance!.id },
        data: { quantity: next },
      });
      const movement = await tx.stockMovement.create({
        data: {
          productId: dto.productId,
          storeId,
          type: 'supplier_return',
          quantity: delta,
          reason: dto.reason,
          createdById: user.id,
        },
      });
      return { movement, newQty: next };
    });
  }

  // ── Price history ─────────────────────────────────────────────────────

  async getPriceHistory(productId: string) {
    return this.prisma.priceHistory.findMany({
      where: { productId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  // ── Reorder alerts ────────────────────────────────────────────────────

  async reorderAlerts() {
    const products = await this.prisma.product.findMany({
      where: { isArchived: false, status: { not: 'inactive' }, minStock: { gt: 0 } },
      include: {
        unit: { select: { code: true, name: true } },
        stockBalances: { select: { quantity: true } },
      },
    });
    return products
      .map((p) => {
        const total = p.stockBalances.reduce((s, b) => s + Number(b.quantity), 0);
        const min = Number(p.minStock);
        return {
          productId: p.id,
          sku: p.sku,
          name: p.name,
          unit: p.unit,
          currentStock: total,
          minStock: min,
          deficit: Math.max(0, min - total),
          status: total <= 0 ? 'out_of_stock' : total <= min ? 'low_stock' : 'ok',
        };
      })
      .filter((p) => p.status !== 'ok')
      .sort((a, b) => b.deficit - a.deficit);
  }
}
