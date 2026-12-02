import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSupplierDto, SupplierQueryDto, UpdateSupplierDto } from './dto/supplier.dto';
import { paginate } from '../../common/dto/pagination.dto';

const CODE_PREFIX = 'S-';
const LEDGER_PREVIEW = 20;

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: SupplierQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.SupplierWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search, mode: 'insensitive' } },
        { supplierCode: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.supplier.findMany({
        where,
        include: {
          _count: { select: { ledger: true, purchaseInvoices: true } },
        },
        orderBy: { createdAt: 'desc' },
        ...paginate(page, pageSize),
      }),
      this.prisma.supplier.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async getById(id: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id },
      include: {
        _count: { select: { purchaseInvoices: true, ledger: true } },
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
    if (!supplier) throw new NotFoundException('Supplier not found');
    return supplier;
  }

  async purchases(id: string, page = 1, pageSize = 20) {
    await this.getById(id);
    const where: Prisma.PurchaseInvoiceWhereInput = { supplierId: id };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.purchaseInvoice.findMany({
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
      this.prisma.purchaseInvoice.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async create(dto: CreateSupplierDto) {
    const supplierCode = dto.supplierCode?.trim() || (await this.generateCode());
    return this.prisma.supplier.create({
      data: {
        supplierCode,
        name: dto.name,
        phone: dto.phone,
        email: dto.email,
        address: dto.address,
        gstin: dto.gstin,
        notes: dto.notes,
      },
      include: {
        _count: { select: { ledger: true, purchaseInvoices: true } },
      },
    });
  }

  async update(id: string, dto: UpdateSupplierDto) {
    await this.getById(id);
    return this.prisma.supplier.update({
      where: { id },
      data: dto,
      include: {
        _count: { select: { ledger: true, purchaseInvoices: true } },
      },
    });
  }

  async remove(id: string) {
    await this.getById(id);
    // Soft delete only — suppliers carry ledger/purchase history.
    return this.prisma.supplier.update({
      where: { id },
      data: { status: 'inactive' },
    });
  }

  private async generateCode(): Promise<string> {
    const count = await this.prisma.supplier.count();
    for (let i = 0; i < 5; i++) {
      const suffix =
        i === 0
          ? String(count + 1).padStart(4, '0')
          : String(Math.floor(1000 + Math.random() * 9000));
      const code = `${CODE_PREFIX}${suffix}`;
      const exists = await this.prisma.supplier.findUnique({
        where: { supplierCode: code },
        select: { id: true },
      });
      if (!exists) return code;
    }
    throw new BadRequestException('Could not allocate supplier code');
  }
}
