import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { paginate, PagedResult } from '../../common/dto/pagination.dto';
import { CreateSyncEventDto, SyncEventQueryDto } from './dto/sync.dto';

@Injectable()
export class SyncService {
  constructor(private readonly prisma: PrismaService) {}

  async listEvents(q: SyncEventQueryDto): Promise<PagedResult<unknown>> {
    const where: Prisma.SyncEventWhereInput = {
      ...(q.processed === 'true' && { processedAt: { not: null } }),
      ...(q.processed === 'false' && { processedAt: null }),
      ...(q.storeId && { storeId: q.storeId }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.syncEvent.findMany({
        where,
        ...paginate(q.page, q.pageSize),
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.syncEvent.count({ where }),
    ]);
    return { items, total, page: q.page ?? 1, pageSize: q.pageSize ?? 20 };
  }

  async createEvent(dto: CreateSyncEventDto) {
    return this.prisma.syncEvent.create({
      data: {
        storeId: dto.storeId,
        terminalId: dto.terminalId,
        entityType: dto.entityType,
        entityId: dto.entityId,
        operation: dto.operation,
        payload: dto.payload,
      },
    });
  }

  async markProcessed(id: string) {
    const event = await this.prisma.syncEvent.findUnique({ where: { id } });
    if (!event) throw new NotFoundException('Sync event not found');
    if (event.processedAt) return event;
    return this.prisma.syncEvent.update({
      where: { id },
      data: { processedAt: new Date() },
    });
  }

  async status() {
    const [pending, last] = await Promise.all([
      this.prisma.syncEvent.count({ where: { processedAt: null } }),
      this.prisma.syncEvent.aggregate({ _max: { createdAt: true } }),
    ]);
    return { pending, lastEventAt: last._max.createdAt };
  }
}
