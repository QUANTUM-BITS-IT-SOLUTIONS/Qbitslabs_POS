import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CustomerQueryDto, CreateCustomerDto, UpdateCustomerDto } from './dto/customer.dto';
import { paginate } from '../../common/dto/pagination.dto';

const CODE_PREFIX = 'C-';
const LEDGER_PREVIEW = 20;

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: CustomerQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.CustomerWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search, mode: 'insensitive' } },
        { customerCode: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.customer.findMany({
        where,
        include: { _count: { select: { ledger: true, sales: true } } },
        orderBy: { createdAt: 'desc' },
        ...paginate(page, pageSize),
      }),
      this.prisma.customer.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async getById(id: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: {
        _count: { select: { sales: true, ledger: true } },
        ledger: {
          take: LEDGER_PREVIEW,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            type: true,
            amount: true,
            balanceAfter: true,
            description: true,
            createdAt: true,
          },
        },
      },
    });
    if (!customer) throw new NotFoundException('Customer not found');
    return customer;
  }

  async purchases(id: string, page = 1, pageSize = 20) {
    await this.getById(id);
    const where: Prisma.SaleWhereInput = { customerId: id };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.sale.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          invoiceNumber: true,
          type: true,
          status: true,
          grandTotal: true,
          completedAt: true,
          createdAt: true,
        },
        ...paginate(page, pageSize),
      }),
      this.prisma.sale.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async create(dto: CreateCustomerDto) {
    const customerCode = dto.customerCode?.trim() || (await this.generateCode());
    return this.prisma.customer.create({
      data: {
        customerCode,
        name: dto.name,
        phone: dto.phone,
        email: dto.email,
        address: dto.address,
        gstin: dto.gstin,
        notes: dto.notes,
      },
      include: { _count: { select: { ledger: true, sales: true } } },
    });
  }

  async update(id: string, dto: UpdateCustomerDto) {
    await this.getById(id);
    return this.prisma.customer.update({
      where: { id },
      data: dto,
      include: { _count: { select: { ledger: true, sales: true } } },
    });
  }

  async remove(id: string) {
    await this.getById(id);
    // Soft delete only — customers carry ledger/sales history.
    return this.prisma.customer.update({
      where: { id },
      data: { status: 'inactive' },
    });
  }

  private async generateCode(): Promise<string> {
    const count = await this.prisma.customer.count();
    for (let i = 0; i < 5; i++) {
      const suffix =
        i === 0
          ? String(count + 1).padStart(4, '0')
          : String(Math.floor(1000 + Math.random() * 9000));
      const code = `${CODE_PREFIX}${suffix}`;
      const exists = await this.prisma.customer.findUnique({
        where: { customerCode: code },
        select: { id: true },
      });
      if (!exists) return code;
    }
    throw new BadRequestException('Could not allocate customer code');
  }
}
