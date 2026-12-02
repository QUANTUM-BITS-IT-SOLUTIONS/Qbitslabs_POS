import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BrandQueryDto, CreateBrandDto, UpdateBrandDto } from './dto/brand.dto';
import { paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class BrandsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: BrandQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.BrandWhereInput = {};
    if (query.search) {
      where.name = { contains: query.search, mode: 'insensitive' };
    }
    const sortBy = ['name', 'createdAt', 'updatedAt', 'status'].includes(query.sortBy ?? '')
      ? (query.sortBy as 'name')
      : 'name';
    const [items, total] = await this.prisma.$transaction([
      this.prisma.brand.findMany({
        where,
        include: { _count: { select: { products: true } } },
        orderBy: { [sortBy]: query.sortDir ?? 'asc' } as Prisma.BrandOrderByWithRelationInput,
        ...paginate(page, pageSize),
      }),
      this.prisma.brand.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async getById(id: string) {
    const brand = await this.prisma.brand.findUnique({
      where: { id },
      include: {
        _count: { select: { products: true } },
        products: {
          take: 20,
          orderBy: { name: 'asc' },
          select: { id: true, sku: true, name: true, sellingPrice: true, status: true },
        },
      },
    });
    if (!brand) throw new NotFoundException('Brand not found');
    return brand;
  }

  async create(dto: CreateBrandDto) {
    const exists = await this.prisma.brand.findUnique({ where: { name: dto.name } });
    if (exists) throw new BadRequestException('Brand name already exists');
    return this.prisma.brand.create({ data: dto });
  }

  async update(id: string, dto: UpdateBrandDto) {
    await this.getById(id);
    if (dto.name) {
      const exists = await this.prisma.brand.findFirst({
        where: { name: dto.name, NOT: { id } },
      });
      if (exists) throw new BadRequestException('Brand name already exists');
    }
    return this.prisma.brand.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    const brand = await this.getById(id);
    if (brand._count.products > 0) {
      throw new BadRequestException('Cannot delete brand that has products');
    }
    await this.prisma.brand.delete({ where: { id } });
    return { ok: true };
  }
}
