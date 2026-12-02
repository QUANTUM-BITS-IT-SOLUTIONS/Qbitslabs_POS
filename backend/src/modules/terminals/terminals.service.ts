import { Prisma } from '@prisma/client';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { paginate, PagedResult } from '../../common/dto/pagination.dto';
import { CreateTerminalDto, TerminalQueryDto, UpdateTerminalDto } from './dto/terminal.dto';

const terminalInclude = {
  store: { select: { id: true, code: true, name: true } },
  branch: { select: { id: true, code: true, name: true } },
} satisfies Prisma.TerminalInclude;

type TerminalWithRelations = Prisma.TerminalGetPayload<{ include: typeof terminalInclude }>;

@Injectable()
export class TerminalsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: TerminalQueryDto): Promise<PagedResult<TerminalWithRelations>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.TerminalWhereInput = {
      ...(query.storeId ? { storeId: query.storeId } : {}),
      ...(query.status ? { status: query.status } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.terminal.findMany({
        where,
        include: terminalInclude,
        orderBy: { createdAt: 'desc' },
        ...paginate(page, pageSize),
      }),
      this.prisma.terminal.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async findOne(id: string): Promise<TerminalWithRelations> {
    const terminal = await this.prisma.terminal.findUnique({
      where: { id },
      include: terminalInclude,
    });
    if (!terminal) throw new NotFoundException('Terminal not found');
    return terminal;
  }

  async create(dto: CreateTerminalDto): Promise<TerminalWithRelations> {
    const store = await this.prisma.store.findUnique({ where: { id: dto.storeId } });
    if (!store) throw new BadRequestException('Store not found');
    if (dto.branchId) {
      const branch = await this.prisma.branch.findUnique({ where: { id: dto.branchId } });
      if (!branch || branch.storeId !== dto.storeId) {
        throw new BadRequestException('Branch not found in this store');
      }
    }
    const exists = await this.prisma.terminal.findUnique({
      where: { storeId_code: { storeId: dto.storeId, code: dto.code } },
    });
    if (exists) throw new ConflictException('Terminal code already exists in this store');

    return this.prisma.terminal.create({
      data: {
        storeId: dto.storeId,
        branchId: dto.branchId,
        code: dto.code,
        name: dto.name,
      },
      include: terminalInclude,
    });
  }

  async update(id: string, dto: UpdateTerminalDto): Promise<TerminalWithRelations> {
    const terminal = await this.prisma.terminal.findUnique({ where: { id } });
    if (!terminal) throw new NotFoundException('Terminal not found');
    return this.prisma.terminal.update({
      where: { id },
      data: dto,
      include: terminalInclude,
    });
  }

  async remove(id: string): Promise<{ ok: boolean }> {
    const terminal = await this.prisma.terminal.findUnique({ where: { id } });
    if (!terminal) throw new NotFoundException('Terminal not found');
    await this.prisma.terminal.delete({ where: { id } });
    return { ok: true };
  }
}
