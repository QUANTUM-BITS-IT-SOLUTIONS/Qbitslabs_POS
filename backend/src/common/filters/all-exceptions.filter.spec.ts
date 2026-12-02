import { ArgumentsHost, BadRequestException, HttpStatus } from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';

function hostFor(url = '/api/v1/test') {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const req = { method: 'GET', url };
  const host = {
    switchToHttp: () => ({ getResponse: () => res, getRequest: () => req }),
  } as unknown as ArgumentsHost;
  return { res, host };
}

describe('AllExceptionsFilter', () => {
  const filter = new AllExceptionsFilter();

  it('maps HttpException to its status and message', () => {
    const { res, host } = hostFor();
    filter.catch(new BadRequestException('bad input'), host);
    expect(res.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    const body = res.json.mock.calls[0][0];
    expect(body.message).toBe('bad input');
    expect(body.statusCode).toBe(400);
    expect(body.path).toBe('/api/v1/test');
    expect(body.timestamp).toBeTruthy();
  });

  it('maps array messages from ValidationPipe', () => {
    const { res, host } = hostFor();
    filter.catch(new BadRequestException(['a is required', 'b is required']), host);
    const body = res.json.mock.calls[0][0];
    expect(body.message).toEqual(['a is required', 'b is required']);
  });

  it('maps unknown errors to 500', () => {
    const { res, host } = hostFor();
    filter.catch(new Error('boom'), host);
    expect(res.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(res.json.mock.calls[0][0].message).toBe('boom');
  });
});
