import { Test } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { PrismaService } from '../../prisma/prisma.service';

describe('HealthController', () => {
  const prisma = { isHealthy: jest.fn() };

  async function build() {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();
    return moduleRef.get(HealthController);
  }

  beforeEach(() => jest.clearAllMocks());

  it('returns ok when database is reachable', async () => {
    prisma.isHealthy.mockResolvedValue(true);
    const res = await (await build()).check();
    expect(res.status).toBe('ok');
    expect(res.db).toBe(true);
    expect(res.timestamp).toBeTruthy();
  });

  it('returns degraded when database is unreachable', async () => {
    prisma.isHealthy.mockResolvedValue(false);
    const res = await (await build()).check();
    expect(res.status).toBe('degraded');
    expect(res.db).toBe(false);
  });
});
