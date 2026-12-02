import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ProductStatus, StockMovementType, TransferStatus } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { paginate, PagedResult } from '../../common/dto/pagination.dto';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';
import {
  AdjustmentDto,
  CreateTransferDto,
  InventoryQueryDto,
  LedgerQueryDto,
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
}
