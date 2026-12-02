import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCustomerLedgerEntryDto, CustomerLedgerQueryDto } from './dto/customer-ledger.dto';
import { paginate } from '../../common/dto/pagination.dto';
import type { AuthUser } from '../../common/guards/jwt-auth.guard';

@Injectable()
export class CustomerLedgerService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: CustomerLedgerQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.CustomerLedgerEntryWhereInput = {};
    if (query.customerId) where.customerId = query.customerId;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.customerLedgerEntry.findMany({
        where,
        include: {
          customer: {
            select: { id: true, customerCode: true, name: true, phone: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        ...paginate(page, pageSize),
      }),
      this.prisma.customerLedgerEntry.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async create(dto: CreateCustomerLedgerEntryDto, user?: AuthUser) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: dto.customerId },
      select: { id: true, outstandingBalance: true },
    });
    if (!customer) throw new NotFoundException('Customer not found');

    const outstanding = Number(customer.outstandingBalance);
    const amount = dto.amount;
    if (dto.type === 'payment' && amount > outstanding) {
      throw new BadRequestException(
        `Payment exceeds outstanding balance (₹${outstanding.toFixed(2)})`,
      );
    }
    const balanceAfter = dto.type === 'credit' ? outstanding + amount : outstanding - amount;

    const [entry] = await this.prisma.$transaction([
      this.prisma.customerLedgerEntry.create({
        data: {
          customerId: dto.customerId,
          type: dto.type,
          amount,
          description: dto.description,
          referenceId: dto.referenceId,
          balanceAfter,
          createdById: user?.id,
        },
      }),
      this.prisma.customer.update({
        where: { id: dto.customerId },
        data: { outstandingBalance: balanceAfter },
      }),
    ]);
    return entry;
  }
}
