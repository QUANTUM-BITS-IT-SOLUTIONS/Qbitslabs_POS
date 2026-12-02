import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CategoryQueryDto, CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { paginate } from '../../common/dto/pagination.dto';

const PRODUCTS_PREVIEW = 20;

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: CategoryQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where = {
      ...(query.parentId !== undefined ? { parentId: query.parentId } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.category.findMany({
        where,
        include: { _count: { select: { children: true, products: true } } },
        orderBy: { name: 'asc' },
        ...paginate(page, pageSize),
      }),
      this.prisma.category.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async getById(id: string) {
    const category = await this.prisma.category.findUnique({
      where: { id },
      include: {
        _count: { select: { children: true, products: true } },
        parent: { select: { id: true, name: true } },
        children: {
          orderBy: { name: 'asc' },
          include: { _count: { select: { products: true } } },
        },
        products: {
          take: PRODUCTS_PREVIEW,
          orderBy: { name: 'asc' },
          select: {
            id: true,
            sku: true,
            name: true,
            sellingPrice: true,
            status: true,
          },
        },
      },
    });
    if (!category) throw new NotFoundException('Category not found');
    return category;
  }

  async create(dto: CreateCategoryDto) {
    await this.assertParentExists(dto.parentId);
    return this.prisma.category.create({
      data: {
        name: dto.name,
        description: dto.description,
        parentId: dto.parentId,
        status: dto.status,
      },
      include: { _count: { select: { children: true, products: true } } },
    });
  }

  async update(id: string, dto: UpdateCategoryDto) {
    await this.getById(id);
    if (dto.parentId !== undefined) await this.assertParentExists(dto.parentId);
    return this.prisma.category.update({
      where: { id },
      data: dto,
      include: { _count: { select: { children: true, products: true } } },
    });
  }

  async remove(id: string) {
    const category = await this.getById(id);
    if (category._count.children > 0) {
      throw new BadRequestException('Cannot delete category with sub-categories');
    }
    if (category._count.products > 0) {
      throw new BadRequestException('Cannot delete category that has products');
    }
    await this.prisma.category.delete({ where: { id } });
    return { ok: true };
  }

  private async assertParentExists(parentId?: string) {
    if (!parentId) return;
    const parent = await this.prisma.category.findUnique({ where: { id: parentId } });
    if (!parent) throw new NotFoundException('Parent category not found');
  }
}
