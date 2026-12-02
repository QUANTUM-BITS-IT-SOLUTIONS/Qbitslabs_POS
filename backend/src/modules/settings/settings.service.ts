import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { paginate, PagedResult } from '../../common/dto/pagination.dto';
import { SettingQueryDto, UpdateSettingDto } from './dto/settings.dto';

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(q: SettingQueryDto): Promise<PagedResult<unknown>> {
    const where: Prisma.ApplicationSettingWhereInput = {
      ...(q.key && { key: { contains: q.key, mode: 'insensitive' } }),
      ...(q.scope && { scope: q.scope }),
      ...(q.scopeId && { scopeId: q.scopeId }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.applicationSetting.findMany({
        where,
        ...paginate(q.page, q.pageSize),
        orderBy: { key: 'asc' },
      }),
      this.prisma.applicationSetting.count({ where }),
    ]);
    return { items, total, page: q.page ?? 1, pageSize: q.pageSize ?? 20 };
  }

  async get(key: string, scope?: string, scopeId?: string) {
    const setting = await this.prisma.applicationSetting.findUnique({ where: { key } });
    if (!setting) throw new NotFoundException(`Setting '${key}' not found`);
    if (scope && scopeId) {
      const scoped = await this.prisma.applicationSetting.findFirst({
        where: { key, scope, scopeId },
      });
      if (scoped) return scoped;
    }
    const global = await this.prisma.applicationSetting.findFirst({
      where: { key, scope: 'global' },
    });
    return global ?? setting;
  }

  async upsert(key: string, dto: UpdateSettingDto) {
    return this.prisma.applicationSetting.upsert({
      where: { key },
      update: {
        ...(dto.value !== undefined && { value: dto.value }),
        ...(dto.scope && { scope: dto.scope }),
        ...(dto.scopeId !== undefined && { scopeId: dto.scopeId }),
      },
      create: {
        key,
        value: dto.value,
        scope: dto.scope ?? 'global',
        scopeId: dto.scopeId,
      },
    });
  }

  async remove(key: string) {
    const setting = await this.prisma.applicationSetting.findUnique({ where: { key } });
    if (!setting) throw new NotFoundException(`Setting '${key}' not found`);
    return this.prisma.applicationSetting.delete({ where: { key } });
  }
}
