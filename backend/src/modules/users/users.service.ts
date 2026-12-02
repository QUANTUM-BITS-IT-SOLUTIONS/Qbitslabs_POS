import { Prisma } from '@prisma/client';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import { paginate, PagedResult, PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';

const BCRYPT_ROUNDS = 12;
const userInclude = {
  store: true,
  roles: { include: { role: true } },
} satisfies Prisma.UserInclude;

type UserWithRelations = Prisma.UserGetPayload<{ include: typeof userInclude }>;
type SafeUser = Omit<UserWithRelations, 'passwordHash'>;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: PaginationQueryDto): Promise<PagedResult<SafeUser>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.UserWhereInput = query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {};
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        include: userInclude,
        orderBy: { createdAt: 'desc' },
        ...paginate(page, pageSize),
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items: items.map(stripPassword), total, page, pageSize };
  }

  async findOne(id: string): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({ where: { id }, include: userInclude });
    if (!user) throw new NotFoundException('User not found');
    return stripPassword(user);
  }

  async create(dto: CreateUserDto): Promise<SafeUser> {
    const email = dto.email.toLowerCase();
    const exists = await this.prisma.user.findUnique({ where: { email } });
    if (exists) throw new ConflictException('Email already registered');
    if (dto.storeId) await this.assertStoreExists(dto.storeId);
    if (dto.roleIds?.length) await this.assertRolesExist(dto.roleIds);

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.prisma.user.create({
      data: {
        name: dto.name,
        email,
        phone: dto.phone,
        storeId: dto.storeId,
        passwordHash,
        roles: dto.roleIds?.length
          ? { create: dto.roleIds.map((roleId) => ({ roleId })) }
          : undefined,
      },
      include: userInclude,
    });
    return stripPassword(user);
  }

  async update(id: string, dto: UpdateUserDto): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    if (dto.email && dto.email.toLowerCase() !== user.email) {
      const exists = await this.prisma.user.findUnique({
        where: { email: dto.email.toLowerCase() },
      });
      if (exists) throw new ConflictException('Email already registered');
    }
    if (dto.storeId) await this.assertStoreExists(dto.storeId);
    if (dto.roleIds) await this.assertRolesExist(dto.roleIds);

    const { roleIds, password, ...data } = dto;
    const updated = await this.prisma.$transaction(async (tx) => {
      if (roleIds !== undefined) {
        await tx.userRole.deleteMany({ where: { userId: id } });
        if (roleIds.length) {
          await tx.userRole.createMany({
            data: roleIds.map((roleId) => ({ userId: id, roleId })),
          });
        }
      }
      return tx.user.update({
        where: { id },
        data: {
          ...data,
          email: dto.email?.toLowerCase(),
          passwordHash: password ? await bcrypt.hash(password, BCRYPT_ROUNDS) : undefined,
        },
        include: userInclude,
      });
    });
    return stripPassword(updated);
  }

  async remove(id: string): Promise<{ ok: boolean }> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    if (user.status === 'inactive') return { ok: true };
    await this.prisma.user.update({ where: { id }, data: { status: 'inactive' } });
    return { ok: true };
  }

  private async assertStoreExists(storeId: string) {
    const store = await this.prisma.store.findUnique({ where: { id: storeId } });
    if (!store) throw new BadRequestException('Store not found');
  }

  private async assertRolesExist(roleIds: string[]) {
    const count = await this.prisma.role.count({ where: { id: { in: roleIds } } });
    if (count !== roleIds.length) throw new BadRequestException('One or more roles not found');
  }
}

function stripPassword<T extends { passwordHash: string }>(user: T): Omit<T, 'passwordHash'> {
  const { passwordHash: _passwordHash, ...rest } = user;
  return rest;
}
