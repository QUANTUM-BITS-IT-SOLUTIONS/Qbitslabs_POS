import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BarcodeQueryDto, CreateBarcodeDto, UpdateBarcodeDto } from './dto/barcode.dto';
import { paginate } from '../../common/dto/pagination.dto';

const barcodeInclude = {
  product: {
    select: {
      id: true,
      sku: true,
      name: true,
      status: true,
      isArchived: true,
      category: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.BarcodeInclude;

@Injectable()
export class BarcodesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: BarcodeQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.BarcodeWhereInput = {};
    if (query.productId) where.productId = query.productId;
    if (query.search) where.code = { contains: query.search };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.barcode.findMany({
        where,
        include: barcodeInclude,
        orderBy: { createdAt: 'desc' },
        ...paginate(page, pageSize),
      }),
      this.prisma.barcode.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async create(dto: CreateBarcodeDto) {
    const product = await this.prisma.product.findFirst({
      where: { id: dto.productId, isArchived: false },
    });
    if (!product) throw new NotFoundException('Product not found');
    await this.assertCodeUnique(dto.code);
    return this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary) {
        await tx.barcode.updateMany({
          where: { productId: dto.productId, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      return tx.barcode.create({
        data: {
          productId: dto.productId,
          code: dto.code,
          type: dto.type ?? 'ean13',
          isPrimary: dto.isPrimary ?? false,
        },
        include: barcodeInclude,
      });
    });
  }

  async update(id: string, dto: UpdateBarcodeDto) {
    const barcode = await this.getById(id);
    if (dto.code && dto.code !== barcode.code) await this.assertCodeUnique(dto.code);
    return this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary) {
        await tx.barcode.updateMany({
          where: { productId: barcode.productId, isPrimary: true, NOT: { id } },
          data: { isPrimary: false },
        });
      }
      return tx.barcode.update({
        where: { id },
        data: dto,
        include: barcodeInclude,
      });
    });
  }

  async remove(id: string) {
    const barcode = await this.getById(id);
    if (barcode.isPrimary) {
      throw new BadRequestException('Cannot delete the primary barcode');
    }
    await this.prisma.barcode.delete({ where: { id } });
    return { ok: true };
  }

  private async getById(id: string) {
    const barcode = await this.prisma.barcode.findUnique({ where: { id } });
    if (!barcode) throw new NotFoundException('Barcode not found');
    return barcode;
  }

  private async assertCodeUnique(code: string) {
    const exists = await this.prisma.barcode.findUnique({ where: { code } });
    if (exists) throw new BadRequestException('Barcode code already exists');
  }
}
