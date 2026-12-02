import { Prisma } from '@prisma/client';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { paginate, PagedResult } from '../../common/dto/pagination.dto';
import { PermissionQueryDto } from './dto/permission.dto';

type PermissionEntity = Prisma.PermissionGetPayload<object>;

@Injectable()
export class PermissionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: PermissionQueryDto): Promise<PagedResult<PermissionEntity>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.PermissionWhereInput = {
      ...(query.module ? { module: query.module } : {}),
      ...(query.search ? { key: { contains: query.search, mode: 'insensitive' as const } } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.permission.findMany({
        where,
        orderBy: [{ module: 'asc' }, { key: 'asc' }],
        ...paginate(page, pageSize),
      }),
      this.prisma.permission.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async findOne(id: string): Promise<PermissionEntity> {
    const permission = await this.prisma.permission.findUnique({ where: { id } });
    if (!permission) throw new NotFoundException('Permission not found');
    return permission;
  }
}
