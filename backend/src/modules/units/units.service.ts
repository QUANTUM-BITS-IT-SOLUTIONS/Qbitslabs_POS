import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateUnitDto, UpdateUnitDto } from './dto/unit.dto';

@Injectable()
export class UnitsService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.unit.findMany({
      orderBy: { code: 'asc' },
      include: { _count: { select: { products: true } } },
    });
  }

  async create(dto: CreateUnitDto) {
    const code = dto.code.toLowerCase();
    const exists = await this.prisma.unit.findUnique({ where: { code } });
    if (exists) throw new BadRequestException('Unit code already exists');
    return this.prisma.unit.create({ data: { ...dto, code } });
  }

  async update(id: string, dto: UpdateUnitDto) {
    await this.getById(id);
    if (dto.code) {
      const code = dto.code.toLowerCase();
      const exists = await this.prisma.unit.findFirst({
        where: { code, NOT: { id } },
      });
      if (exists) throw new BadRequestException('Unit code already exists');
      dto.code = code;
    }
    return this.prisma.unit.update({ where: { id }, data: dto });
  }

  private async getById(id: string) {
    const unit = await this.prisma.unit.findUnique({ where: { id } });
    if (!unit) throw new NotFoundException('Unit not found');
    return unit;
  }
}
