import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PaginationQueryDto } from './pagination.dto';
import { LoginDto } from '../../modules/auth/dto/auth.dto';

describe('DTO validation', () => {
  it('accepts valid pagination params', async () => {
    const dto = plainToInstance(PaginationQueryDto, { page: '2', pageSize: '50', sortDir: 'asc' });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.page).toBe(2);
    expect(dto.pageSize).toBe(50);
  });

  it('rejects pageSize over 200', async () => {
    const dto = plainToInstance(PaginationQueryDto, { pageSize: '500' });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });

  it('rejects invalid sortDir', async () => {
    const dto = plainToInstance(PaginationQueryDto, { sortDir: 'sideways' });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });

  it('rejects login without email', async () => {
    const dto = plainToInstance(LoginDto, { password: 'x' });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });

  it('rejects non-email login', async () => {
    const dto = plainToInstance(LoginDto, { email: 'not-an-email', password: 'x' });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });
});
