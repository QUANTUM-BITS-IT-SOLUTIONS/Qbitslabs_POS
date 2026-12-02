import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { paginate, PagedResult } from '../../common/dto/pagination.dto';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';
import { AuditLogQueryDto, CreateAuditLogDto } from './dto/audit-logs.dto';

@Injectable()
export class AuditLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(q: AuditLogQueryDto): Promise<PagedResult<unknown>> {
    const where: Prisma.AuditLogWhereInput = {
      ...(q.userId && { userId: q.userId }),
      ...(q.action && { action: { contains: q.action, mode: 'insensitive' } }),
      ...(q.entityType && { entityType: q.entityType }),
      ...(q.entityId && { entityId: q.entityId }),
      ...(q.from || q.to
        ? {
            createdAt: {
              ...(q.from && { gte: new Date(q.from) }),
              ...(q.to && { lte: new Date(q.to) }),
            },
          }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        ...paginate(q.page, q.pageSize),
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { id: true, name: true, email: true } } },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, total, page: q.page ?? 1, pageSize: q.pageSize ?? 20 };
  }

  async create(dto: CreateAuditLogDto, req: Request & { user?: AuthUser }) {
    const log = await this.prisma.auditLog.create({
      data: {
        userId: req.user?.id,
        action: dto.action,
        entityType: dto.entityType,
        entityId: dto.entityId,
        metadata: (dto.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
        ip: req.ip,
      },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    return log;
  }
}
