import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaService } from './prisma.service';

jest.mock('@prisma/adapter-mariadb', () => ({
  PrismaMariaDb: jest.fn().mockImplementation(() => ({
    provider: 'mysql',
    adapterName: 'mock',
  })),
}));

jest.mock('../generated/prisma/client', () => ({
  PrismaClient: class {
    constructor(public clientOptions: unknown) {}
  },
}));

describe('PrismaService', () => {
  it('passes the tenant URL parts and a pool size of 20 to the adapter', () => {
    const service = new PrismaService({
      url: 'mysql://tenant_user:p%40ss@db.example:3307/tenant_db',
      logQueries: false,
      poolSize: 20,
    });

    expect(PrismaMariaDb).toHaveBeenCalledWith({
      host: 'db.example',
      port: 3307,
      user: 'tenant_user',
      password: 'p@ss',
      database: 'tenant_db',
      connectionLimit: 20,
    });
    expect((service as any).clientOptions.adapter).toBeDefined();
  });

  it('defaults the pool size to 20', () => {
    new PrismaService({ url: 'mysql://u:p@h/d', logQueries: false });
    expect(PrismaMariaDb).toHaveBeenLastCalledWith(
      expect.objectContaining({ connectionLimit: 20, port: 3306 }),
    );
  });
});
