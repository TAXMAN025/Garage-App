import type { ArgumentsHost } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { DatabaseUnavailableFilter } from './database-unavailable.filter.js';

const hostWith = (res: { status: (n: number) => unknown }) =>
  ({
    getType: () => 'http',
    switchToHttp: () => ({ getResponse: () => res }),
  }) as unknown as ArgumentsHost;

describe('DatabaseUnavailableFilter', () => {
  it('answers 503 with a friendly message when the database is unreachable', () => {
    const json = vi.fn();
    const status = vi.fn(() => ({ json }));
    const err = new Prisma.PrismaClientKnownRequestError("Can't reach database server at x", {
      code: 'P1001',
      clientVersion: '7',
    });
    new DatabaseUnavailableFilter().catch(err, hostWith({ status }));
    expect(status).toHaveBeenCalledWith(503);
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 503 }));
  });
});
