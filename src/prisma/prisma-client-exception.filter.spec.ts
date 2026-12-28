import { ArgumentsHost } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaClientExceptionFilter } from './prisma-client-exception.filter';

function run(code: string, meta: Record<string, unknown>) {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({ getResponse: () => ({ status }) }),
  } as unknown as ArgumentsHost;
  const error = new Prisma.PrismaClientKnownRequestError('boom', {
    code,
    clientVersion: 'test',
    meta,
  });
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  new PrismaClientExceptionFilter().catch(error, host);
  return { status, json };
}

describe('PrismaClientExceptionFilter', () => {
  afterEach(() => jest.restoreAllMocks());

  it('maps P2002 to 409', () => {
    const { status, json } = run('P2002', { target: 'Article_title_key' });
    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith({
      statusCode: 409,
      message: 'title is already used',
    });
  });

  it('maps P2025 to 404', () => {
    const { status } = run('P2025', {});
    expect(status).toHaveBeenCalledWith(404);
  });
});
