import { Prisma } from '@prisma/client';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateStoreDto, UpdateStoreDto } from './dto/store.dto';

const storeInclude = {
  _count: { select: { branches: true, terminals: true } },
} satisfies Prisma.StoreInclude;

type StoreWithCounts = Prisma.StoreGetPayload<{ include: typeof storeInclude }>;

@Injectable()
export class StoresService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<StoreWithCounts[]> {
    return this.prisma.store.findMany({
      include: storeInclude,
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string): Promise<StoreWithCounts> {
    const store = await this.prisma.store.findUnique({ where: { id }, include: storeInclude });
    if (!store) throw new NotFoundException('Store not found');
    return store;
  }

  async create(dto: CreateStoreDto) {
    const exists = await this.prisma.store.findUnique({ where: { code: dto.code } });
    if (exists) throw new ConflictException('Store code already exists');
    return this.prisma.store.create({ data: dto, include: storeInclude });
  }

  async update(id: string, dto: UpdateStoreDto) {
    const store = await this.prisma.store.findUnique({ where: { id } });
    if (!store) throw new NotFoundException('Store not found');
    if (dto.code && dto.code !== store.code) {
      const exists = await this.prisma.store.findUnique({ where: { code: dto.code } });
      if (exists) throw new ConflictException('Store code already exists');
    }
    return this.prisma.store.update({ where: { id }, data: dto, include: storeInclude });
  }

  async remove(id: string): Promise<{ ok: boolean }> {
    const store = await this.prisma.store.findUnique({
      where: { id },
      include: {
        _count: { select: { branches: true, terminals: true, users: true } },
      },
    });
    if (!store) throw new NotFoundException('Store not found');
    const { branches, terminals, users } = store._count;
    if (branches > 0 || terminals > 0 || users > 0) {
      throw new ConflictException(
        `Store has ${branches} branch(es), ${terminals} terminal(s), ${users} user(s) — cannot delete`,
      );
    }
    await this.prisma.store.delete({ where: { id } });
    return { ok: true };
  }
}
