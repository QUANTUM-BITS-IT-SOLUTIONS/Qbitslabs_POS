import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateProductBarcodeDto,
  CreateProductDto,
  ProductQueryDto,
  UpdateProductBarcodeDto,
  UpdateProductDto,
} from './dto/product.dto';
import { paginate } from '../../common/dto/pagination.dto';

const productInclude = {
  category: { select: { id: true, name: true } },
  brand: { select: { id: true, name: true } },
  unit: { select: { id: true, code: true, name: true, kind: true } },
  taxProfile: { select: { id: true, name: true } },
  barcodes: {
    select: { id: true, code: true, type: true, isPrimary: true },
    orderBy: { createdAt: 'asc' as const },
  },
  stockBalances: {
    select: {
      storeId: true,
      quantity: true,
      reserved: true,
      store: { select: { id: true, name: true } },
    },
  },
  productSuppliers: {
    include: {
      supplier: { select: { id: true, name: true, supplierCode: true, phone: true } },
    },
    orderBy: { isPreferred: 'desc' as const },
  },
  sellingUnits: {
    include: { unit: { select: { id: true, code: true, name: true, kind: true } } },
    orderBy: { createdAt: 'asc' as const },
  },
  batches: {
    orderBy: { expiryDate: 'asc' as const },
    take: 10,
  },
} satisfies Prisma.ProductInclude;

type ProductWithStock = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

const SORTABLE = [
  'name',
  'sku',
  'sellingPrice',
  'purchasePrice',
  'mrp',
  'minStock',
  'status',
  'createdAt',
  'updatedAt',
];

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ProductQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.ProductWhereInput = { isArchived: false };
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { sku: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.brandId) where.brandId = query.brandId;
    if (query.status) where.status = query.status;
    if (query.lowStock) {
      const ids = await this.lowStockProductIds();
      where.id = { in: ids };
    }
    const sortBy = SORTABLE.includes(query.sortBy ?? '')
      ? (query.sortBy as (typeof SORTABLE)[number])
      : 'name';
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: productInclude,
        orderBy: { [sortBy]: query.sortDir ?? 'asc' } as Prisma.ProductOrderByWithRelationInput,
        ...paginate(page, pageSize),
      }),
      this.prisma.product.count({ where }),
    ]);
    return {
      items: rows.map((p) => this.serialize(p)),
      total,
      page,
      pageSize,
    };
  }

  async getById(id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, isArchived: false },
      include: productInclude,
    });
    if (!product) throw new NotFoundException('Product not found');
    return this.serialize(product);
  }

  async findByBarcode(code: string) {
    const barcode = await this.prisma.barcode.findUnique({
      where: { code },
      include: { product: { include: productInclude } },
    });
    if (!barcode || barcode.product.isArchived) {
      throw new NotFoundException('Barcode not found');
    }
    return this.serialize(barcode.product);
  }

  async create(dto: CreateProductDto) {
    await this.assertSkuUnique(dto.sku);
    await this.assertRefs(dto);
    const { barcode, ...data } = dto;
    const product = await this.prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data,
        include: productInclude,
      });
      if (barcode) {
        await tx.barcode.create({
          data: { productId: created.id, code: barcode, type: 'ean13', isPrimary: true },
        });
      }
      return tx.product.findUniqueOrThrow({
        where: { id: created.id },
        include: productInclude,
      });
    });
    return this.serialize(product);
  }

  async update(id: string, dto: UpdateProductDto, userId?: string) {
    const existing = await this.getById(id);
    if (dto.sku && dto.sku !== existing.sku) await this.assertSkuUnique(dto.sku);
    await this.assertRefs(dto);

    // Track price changes.
    const priceChanges: { type: string; oldPrice: number | null; newPrice: number }[] = [];
    if (dto.purchasePrice !== undefined && Number(dto.purchasePrice) !== Number(existing.purchasePrice)) {
      priceChanges.push({ type: 'purchase', oldPrice: Number(existing.purchasePrice), newPrice: dto.purchasePrice });
    }
    if (dto.sellingPrice !== undefined && Number(dto.sellingPrice) !== Number(existing.sellingPrice)) {
      priceChanges.push({ type: 'selling', oldPrice: Number(existing.sellingPrice), newPrice: dto.sellingPrice });
    }
    if (dto.mrp !== undefined && Number(dto.mrp) !== Number(existing.mrp ?? 0)) {
      priceChanges.push({ type: 'mrp', oldPrice: existing.mrp ? Number(existing.mrp) : null, newPrice: dto.mrp });
    }

    const product = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id },
        data: dto,
        include: productInclude,
      });
      for (const change of priceChanges) {
        await tx.priceHistory.create({
          data: {
            productId: id,
            type: change.type,
            oldPrice: change.oldPrice,
            newPrice: change.newPrice,
            changedById: userId ?? null,
          },
        });
      }
      return updated;
    });
    return this.serialize(product);
  }

  async archive(id: string) {
    await this.getById(id);
    await this.prisma.product.update({
      where: { id },
      data: { isArchived: true, status: 'inactive' },
    });
    return { ok: true };
  }

  async addBarcode(productId: string, dto: CreateProductBarcodeDto) {
    await this.getById(productId);
    await this.assertBarcodeCodeUnique(dto.code);
    const barcode = await this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary) {
        await tx.barcode.updateMany({
          where: { productId, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      return tx.barcode.create({
        data: {
          productId,
          code: dto.code,
          type: dto.type ?? 'ean13',
          isPrimary: dto.isPrimary ?? false,
        },
      });
    });
    return barcode;
  }

  async updateBarcode(productId: string, barcodeId: string, dto: UpdateProductBarcodeDto) {
    await this.getById(productId);
    const barcode = await this.prisma.barcode.findFirst({
      where: { id: barcodeId, productId },
    });
    if (!barcode) throw new NotFoundException('Barcode not found');
    if (dto.code && dto.code !== barcode.code) await this.assertBarcodeCodeUnique(dto.code);
    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary) {
        await tx.barcode.updateMany({
          where: { productId, isPrimary: true, NOT: { id: barcodeId } },
          data: { isPrimary: false },
        });
      }
      return tx.barcode.update({ where: { id: barcodeId }, data: dto });
    });
    return updated;
  }

  async removeBarcode(productId: string, barcodeId: string) {
    await this.getById(productId);
    const barcode = await this.prisma.barcode.findFirst({
      where: { id: barcodeId, productId },
    });
    if (!barcode) throw new NotFoundException('Barcode not found');
    if (barcode.isPrimary) {
      throw new BadRequestException('Cannot delete the primary barcode');
    }
    await this.prisma.barcode.delete({ where: { id: barcodeId } });
    return { ok: true };
  }

  // ── Product suppliers ─────────────────────────────────────────────────

  async addSupplier(productId: string, dto: { supplierId: string; purchasePrice: number; isPreferred?: boolean }) {
    await this.getById(productId);
    const supplier = await this.prisma.supplier.findUnique({ where: { id: dto.supplierId } });
    if (!supplier) throw new NotFoundException('Supplier not found');
    return this.prisma.productSupplier.upsert({
      where: { productId_supplierId: { productId, supplierId: dto.supplierId } },
      create: {
        productId,
        supplierId: dto.supplierId,
        purchasePrice: dto.purchasePrice,
        isPreferred: dto.isPreferred ?? false,
      },
      update: {
        purchasePrice: dto.purchasePrice,
        isPreferred: dto.isPreferred ?? false,
      },
      include: { supplier: { select: { id: true, name: true, supplierCode: true } } },
    });
  }

  async removeSupplier(productId: string, supplierId: string) {
    await this.getById(productId);
    await this.prisma.productSupplier.delete({
      where: { productId_supplierId: { productId, supplierId } },
    });
    return { ok: true };
  }

  // ── Selling units ─────────────────────────────────────────────────────

  async addSellingUnit(productId: string, dto: { unitId: string; quantity: number; sellingPrice: number; barcode?: string; isDefault?: boolean }) {
    await this.getById(productId);
    const unit = await this.prisma.unit.findUnique({ where: { id: dto.unitId } });
    if (!unit) throw new NotFoundException('Unit not found');
    if (dto.barcode) {
      const existing = await this.prisma.productSellingUnit.findUnique({ where: { barcode: dto.barcode } });
      if (existing) throw new BadRequestException('Selling unit barcode already exists');
    }
    return this.prisma.productSellingUnit.upsert({
      where: { productId_unitId: { productId, unitId: dto.unitId } },
      create: {
        productId,
        unitId: dto.unitId,
        quantity: dto.quantity,
        sellingPrice: dto.sellingPrice,
        barcode: dto.barcode,
        isDefault: dto.isDefault ?? false,
      },
      update: {
        quantity: dto.quantity,
        sellingPrice: dto.sellingPrice,
        barcode: dto.barcode,
        isDefault: dto.isDefault ?? false,
      },
      include: { unit: { select: { id: true, code: true, name: true, kind: true } } },
    });
  }

  async removeSellingUnit(productId: string, unitId: string) {
    await this.getById(productId);
    await this.prisma.productSellingUnit.delete({
      where: { productId_unitId: { productId, unitId } },
    });
    return { ok: true };
  }

  // ── Batches ───────────────────────────────────────────────────────────

  async addBatch(productId: string, dto: { batchNumber: string; expiryDate?: string; quantity: number; purchasePrice: number }) {
    await this.getById(productId);
    return this.prisma.productBatch.upsert({
      where: { productId_batchNumber: { productId, batchNumber: dto.batchNumber } },
      create: {
        productId,
        batchNumber: dto.batchNumber,
        expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : null,
        quantity: dto.quantity,
        purchasePrice: dto.purchasePrice,
      },
      update: {
        expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : null,
        quantity: dto.quantity,
        purchasePrice: dto.purchasePrice,
      },
    });
  }

  async removeBatch(productId: string, batchId: string) {
    await this.getById(productId);
    await this.prisma.productBatch.delete({ where: { id: batchId } });
    return { ok: true };
  }

  // ── Bulk import/export ────────────────────────────────────────────────

  async exportAll() {
    const products = await this.prisma.product.findMany({
      where: { isArchived: false },
      include: {
        category: { select: { name: true } },
        brand: { select: { name: true } },
        unit: { select: { code: true } },
        taxProfile: { select: { name: true } },
        barcodes: { select: { code: true, type: true, isPrimary: true } },
        productSuppliers: {
          include: { supplier: { select: { supplierCode: true } } },
        },
        sellingUnits: {
          include: { unit: { select: { code: true } } },
        },
        batches: true,
      },
      orderBy: { sku: 'asc' },
    });
    return {
      exportedAt: new Date().toISOString(),
      count: products.length,
      products: products.map((p) => ({
        sku: p.sku,
        name: p.name,
        description: p.description,
        category: p.category.name,
        brand: p.brand?.name,
        unit: p.unit.code,
        taxProfile: p.taxProfile?.name,
        purchasePrice: Number(p.purchasePrice),
        sellingPrice: Number(p.sellingPrice),
        mrp: p.mrp ? Number(p.mrp) : null,
        packType: p.packType,
        hsnCode: p.hsnCode,
        minStock: Number(p.minStock),
        status: p.status,
        barcodes: p.barcodes.map((b) => ({ code: b.code, type: b.type, isPrimary: b.isPrimary })),
        suppliers: p.productSuppliers.map((ps) => ({
          supplierCode: ps.supplier.supplierCode,
          purchasePrice: Number(ps.purchasePrice),
          isPreferred: ps.isPreferred,
        })),
        sellingUnits: p.sellingUnits.map((su) => ({
          unit: su.unit.code,
          quantity: Number(su.quantity),
          sellingPrice: Number(su.sellingPrice),
          barcode: su.barcode,
          isDefault: su.isDefault,
        })),
        batches: p.batches.map((b) => ({
          batchNumber: b.batchNumber,
          expiryDate: b.expiryDate?.toISOString().slice(0, 10),
          quantity: Number(b.quantity),
          purchasePrice: Number(b.purchasePrice),
        })),
      })),
    };
  }

  async importMany(rows: Record<string, unknown>[]) {
    const results = { created: 0, updated: 0, skipped: 0, errors: [] as string[] };
    for (const row of rows) {
      try {
        const sku = String(row.sku ?? '').trim();
        const name = String(row.name ?? '').trim();
        if (!sku || !name) {
          results.skipped++;
          results.errors.push(`Row missing sku or name: ${JSON.stringify(row).slice(0, 80)}`);
          continue;
        }
        const existing = await this.prisma.product.findUnique({ where: { sku } });
        const category = await this.prisma.category.findFirst({
          where: { name: String(row.category ?? '') },
        });
        const unit = await this.prisma.unit.findFirst({
          where: { code: String(row.unit ?? 'pcs') },
        });
        if (!category || !unit) {
          results.skipped++;
          results.errors.push(`SKU ${sku}: category or unit not found`);
          continue;
        }
        const data = {
          name,
          description: row.description ? String(row.description) : null,
          categoryId: category.id,
          unitId: unit.id,
          purchasePrice: Number(row.purchasePrice ?? 0),
          sellingPrice: Number(row.sellingPrice ?? 0),
          mrp: row.mrp ? Number(row.mrp) : null,
          packType: (row.packType as 'packaged' | 'loose') ?? 'packaged',
          hsnCode: row.hsnCode ? String(row.hsnCode) : null,
          minStock: Number(row.minStock ?? 0),
          status: (row.status as 'active' | 'inactive' | 'out_of_stock') ?? 'active',
        };
        if (existing) {
          await this.prisma.product.update({ where: { id: existing.id }, data });
          results.updated++;
        } else {
          await this.prisma.product.create({ data: { ...data, sku } });
          results.created++;
        }
      } catch (e) {
        results.skipped++;
        results.errors.push(`Row ${JSON.stringify(row).slice(0, 60)}: ${(e as Error).message}`);
      }
    }
    return results;
  }

  private serialize(p: ProductWithStock) {
    const stock = p.stockBalances.reduce((sum, b) => sum + Number(b.quantity), 0);
    const stockByStore = p.stockBalances.map((b) => ({
      storeId: b.storeId,
      store: b.store,
      quantity: Number(b.quantity),
      reserved: Number(b.reserved),
    }));
    const { stockBalances: _stockBalances, ...rest } = p;
    return { ...rest, stock, stockByStore };
  }

  private async lowStockProductIds(): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT p.id
      FROM "Product" p
      LEFT JOIN "StockBalance" sb ON sb."productId" = p.id
      WHERE p."isArchived" = false
      GROUP BY p.id
      HAVING COALESCE(SUM(sb.quantity), 0) <= p."minStock"
    `;
    return rows.map((r) => r.id);
  }

  private async assertSkuUnique(sku: string) {
    const exists = await this.prisma.product.findUnique({ where: { sku } });
    if (exists) throw new BadRequestException('SKU already exists');
  }

  private async assertBarcodeCodeUnique(code: string) {
    const exists = await this.prisma.barcode.findUnique({ where: { code } });
    if (exists) throw new BadRequestException('Barcode code already exists');
  }

  private async assertRefs(dto: {
    categoryId?: string;
    unitId?: string;
    brandId?: string;
    taxProfileId?: string;
  }) {
    if (dto.categoryId) {
      const c = await this.prisma.category.findUnique({ where: { id: dto.categoryId } });
      if (!c) throw new NotFoundException('Category not found');
    }
    if (dto.unitId) {
      const u = await this.prisma.unit.findUnique({ where: { id: dto.unitId } });
      if (!u) throw new NotFoundException('Unit not found');
    }
    if (dto.brandId) {
      const b = await this.prisma.brand.findUnique({ where: { id: dto.brandId } });
      if (!b) throw new NotFoundException('Brand not found');
    }
    if (dto.taxProfileId) {
      const t = await this.prisma.taxProfile.findUnique({ where: { id: dto.taxProfileId } });
      if (!t) throw new NotFoundException('Tax profile not found');
    }
  }
}
