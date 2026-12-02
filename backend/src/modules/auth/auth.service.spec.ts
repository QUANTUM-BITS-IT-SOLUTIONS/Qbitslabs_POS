import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('AuthService', () => {
  const prisma = {
    user: { findUnique: jest.fn(), update: jest.fn(), create: jest.fn() },
    session: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
  };
  const jwt = { signAsync: jest.fn().mockResolvedValue('signed.jwt.token') };
  const config = {
    get: jest.fn((k: string, d?: string) => (k === 'JWT_SECRET' ? 'test-secret' : d)),
  };

  const service = new AuthService(prisma as never, jwt as never, config as never);

  beforeEach(() => jest.clearAllMocks());

  it('rejects unknown email', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.login({ email: 'x@x.com', password: 'pw' }, {})).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects inactive user', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: '1', status: 'inactive', passwordHash: 'x' });
    await expect(service.login({ email: 'x@x.com', password: 'pw' }, {})).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects wrong password', async () => {
    const hash = bcrypt.hashSync('right', 4);
    prisma.user.findUnique.mockResolvedValue({
      id: '1',
      status: 'active',
      passwordHash: hash,
      roles: [],
    });
    await expect(service.login({ email: 'x@x.com', password: 'wrong' }, {})).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('issues tokens on valid login and creates session', async () => {
    const hash = bcrypt.hashSync('right', 4);
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'a@b.com',
      status: 'active',
      passwordHash: hash,
      roles: [],
    });
    prisma.session.create.mockResolvedValue({});
    const res = await service.login({ email: 'a@b.com', password: 'right' }, { ip: '1.2.3.4' });
    expect(res.accessToken).toBe('signed.jwt.token');
    expect(res.refreshToken).toHaveLength(96);
    expect(prisma.session.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ userId: 'u1', ip: '1.2.3.4' }) }),
    );
  });

  it('refresh rejects unknown token', async () => {
    prisma.session.findUnique.mockResolvedValue(null);
    await expect(service.refresh({ refreshToken: 'nope' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('refresh rotates a valid session', async () => {
    prisma.session.findUnique.mockResolvedValue({
      id: 's1',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: { id: 'u1', email: 'a@b.com', status: 'active' },
    });
    prisma.session.update.mockResolvedValue({});
    prisma.session.create.mockResolvedValue({});
    const res = await service.refresh({ refreshToken: 'tok' });
    expect(res.accessToken).toBe('signed.jwt.token');
    expect(prisma.session.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 's1' } }),
    );
  });
});
