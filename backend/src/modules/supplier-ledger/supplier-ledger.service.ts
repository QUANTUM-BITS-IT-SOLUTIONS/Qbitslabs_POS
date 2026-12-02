import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSupplierLedgerEntryDto, SupplierLedgerQueryDto } from './dto/supplier-ledger.dto';
import { paginate } from '../../common/dto/pagination.dto';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';

@Injectable()
export class SupplierLedgerService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: SupplierLedgerQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.SupplierLedgerEntryWhereInput = {};
    if (query.supplierId) where.supplierId = query.supplierId;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.supplierLedgerEntry.findMany({
        where,
        include: {
          supplier: {
            select: { id: true, supplierCode: true, name: true, phone: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        ...paginate(page, pageSize),
      }),
      this.prisma.supplierLedgerEntry.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async create(dto: CreateSupplierLedgerEntryDto, user?: AuthUser) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: dto.supplierId },
      select: { id: true, outstandingBalance: true },
    });
    if (!supplier) throw new NotFoundException('Supplier not found');

    const outstanding = Number(supplier.outstandingBalance);
    const amount = dto.amount;
    if (dto.type === 'payment' && amount > outstanding) {
      throw new BadRequestException(
        `Payment exceeds outstanding balance (₹${outstanding.toFixed(2)})`,
      );
    }
    const balanceAfter = dto.type === 'credit' ? outstanding + amount : outstanding - amount;

    const [entry] = await this.prisma.$transaction([
      this.prisma.supplierLedgerEntry.create({
        data: {
          supplierId: dto.supplierId,
          type: dto.type,
          amount,
          description: dto.description,
          referenceId: dto.referenceId,
          balanceAfter,
          createdById: user?.id,
        },
      }),
      this.prisma.supplier.update({
        where: { id: dto.supplierId },
        data: { outstandingBalance: balanceAfter },
      }),
    ]);
    return entry;
  }
}
