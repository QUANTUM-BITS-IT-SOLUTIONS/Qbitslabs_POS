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

  async update(id: string, dto: UpdateProductDto) {
    const existing = await this.getById(id);
    if (dto.sku && dto.sku !== existing.sku) await this.assertSkuUnique(dto.sku);
    await this.assertRefs(dto);
    const product = await this.prisma.product.update({
      where: { id },
      data: dto,
      include: productInclude,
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
