import { Prisma } from '@prisma/client';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateRoleDto, UpdateRoleDto } from './dto/role.dto';

const roleListInclude = {
  _count: { select: { permissions: true, userRoles: true } },
} satisfies Prisma.RoleInclude;

const roleDetailInclude = {
  permissions: { include: { permission: true } },
  _count: { select: { userRoles: true } },
} satisfies Prisma.RoleInclude;

type RoleListItem = Prisma.RoleGetPayload<{ include: typeof roleListInclude }>;
type RoleDetail = Prisma.RoleGetPayload<{ include: typeof roleDetailInclude }>;

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<RoleListItem[]> {
    return this.prisma.role.findMany({
      include: roleListInclude,
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string): Promise<RoleDetail> {
    const role = await this.prisma.role.findUnique({ where: { id }, include: roleDetailInclude });
    if (!role) throw new NotFoundException('Role not found');
    return role;
  }

  async create(dto: CreateRoleDto): Promise<RoleDetail> {
    const exists = await this.prisma.role.findUnique({ where: { name: dto.name } });
    if (exists) throw new ConflictException('Role name already exists');
    if (dto.permissionIds?.length) await this.assertPermissionsExist(dto.permissionIds);

    return this.prisma.role.create({
      data: {
        name: dto.name,
        description: dto.description,
        permissions: dto.permissionIds?.length
          ? { create: dto.permissionIds.map((permissionId) => ({ permissionId })) }
          : undefined,
      },
      include: roleDetailInclude,
    });
  }

  async update(id: string, dto: UpdateRoleDto): Promise<RoleDetail> {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundException('Role not found');
    if (dto.name && dto.name !== role.name) {
      const exists = await this.prisma.role.findUnique({ where: { name: dto.name } });
      if (exists) throw new ConflictException('Role name already exists');
    }
    if (dto.permissionIds) await this.assertPermissionsExist(dto.permissionIds);

    const { permissionIds, ...data } = dto;
    return this.prisma.$transaction(async (tx) => {
      if (permissionIds !== undefined) {
        await tx.rolePermission.deleteMany({ where: { roleId: id } });
        if (permissionIds.length) {
          await tx.rolePermission.createMany({
            data: permissionIds.map((permissionId) => ({ roleId: id, permissionId })),
          });
        }
      }
      return tx.role.update({ where: { id }, data, include: roleDetailInclude });
    });
  }

  async remove(id: string): Promise<{ ok: boolean }> {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: { _count: { select: { userRoles: true } } },
    });
    if (!role) throw new NotFoundException('Role not found');
    if (role.isSystem) throw new BadRequestException('System roles cannot be deleted');
    if (role._count.userRoles > 0) {
      throw new BadRequestException('Role has assigned users and cannot be deleted');
    }
    await this.prisma.role.delete({ where: { id } });
    return { ok: true };
  }

  private async assertPermissionsExist(permissionIds: string[]) {
    const count = await this.prisma.permission.count({
      where: { id: { in: permissionIds } },
    });
    if (count !== permissionIds.length) {
      throw new BadRequestException('One or more permissions not found');
    }
  }
}
