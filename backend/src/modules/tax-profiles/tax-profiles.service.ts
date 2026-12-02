import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateTaxProfileDto,
  TaxProfileQueryDto,
  UpdateTaxProfileDto,
} from './dto/tax-profile.dto';
import { paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class TaxProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: TaxProfileQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.TaxProfileWhereInput = {};
    if (query.search) {
      where.name = { contains: query.search, mode: 'insensitive' };
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.taxProfile.findMany({
        where,
        include: {
          category: { select: { id: true, name: true } },
          _count: { select: { products: true } },
        },
        orderBy: { name: 'asc' },
        ...paginate(page, pageSize),
      }),
      this.prisma.taxProfile.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async getById(id: string) {
    const taxProfile = await this.prisma.taxProfile.findUnique({
      where: { id },
      include: {
        category: { select: { id: true, name: true } },
        _count: { select: { products: true } },
        products: {
          take: 20,
          orderBy: { name: 'asc' },
          select: { id: true, sku: true, name: true, sellingPrice: true, status: true },
        },
      },
    });
    if (!taxProfile) throw new NotFoundException('Tax profile not found');
    return taxProfile;
  }

  async create(dto: CreateTaxProfileDto) {
    await this.assertUniqueName(dto.name);
    await this.assertCategoryExists(dto.categoryId);
    return this.prisma.taxProfile.create({ data: dto });
  }

  async update(id: string, dto: UpdateTaxProfileDto) {
    await this.getById(id);
    if (dto.name) await this.assertUniqueName(dto.name, id);
    if (dto.categoryId !== undefined) await this.assertCategoryExists(dto.categoryId);
    return this.prisma.taxProfile.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    const taxProfile = await this.getById(id);
    if (taxProfile._count.products > 0) {
      throw new BadRequestException('Cannot delete tax profile used by products');
    }
    await this.prisma.taxProfile.delete({ where: { id } });
    return { ok: true };
  }

  private async assertUniqueName(name: string, excludeId?: string) {
    const existing = await this.prisma.taxProfile.findFirst({
      where: { name, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
    });
    if (existing) throw new BadRequestException('Tax profile name already exists');
  }

  private async assertCategoryExists(categoryId?: string) {
    if (!categoryId) return;
    const category = await this.prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) throw new NotFoundException('Category not found');
  }
}
