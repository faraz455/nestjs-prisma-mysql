import { Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { PrismaClientExceptionFilter } from '../prisma/prisma-client-exception.filter';
import { ArticlesService } from './articles.service';

// These specs run against a real, disposable MySQL database with the
// migrations applied. Set TEST_DATABASE_URL to enable them.
const url = process.env.TEST_DATABASE_URL;
const describeDb = url ? describe : describe.skip;

describeDb('ArticlesService (Prisma + MySQL)', () => {
  let prisma: PrismaService;
  let service: ArticlesService;

  beforeAll(async () => {
    prisma = new PrismaService({ url, logQueries: false });
    await prisma.initService();
    service = new ArticlesService(prisma);
  });

  beforeEach(async () => {
    await prisma.article.deleteMany();
  });

  afterAll(async () => {
    await prisma.article.deleteMany();
    await prisma.$disconnect();
  });

  it('creates, reads, updates and deletes an article', async () => {
    const { id } = await service.create({
      title: 'First',
      body: 'Body',
      published: false,
    });

    const created = await service.findOne(id);
    expect(created).toMatchObject({
      articleId: id,
      title: 'First',
      body: 'Body',
      description: null,
      published: false,
    });
    expect(created.createdAt).toBeInstanceOf(Date);

    await service.update(id, { title: 'Renamed', published: true });
    expect(await service.findOne(id)).toMatchObject({
      title: 'Renamed',
      published: true,
    });

    await service.remove(id);
    await expect(service.findOne(id)).rejects.toMatchObject({ code: 'P2025' });
  });

  it('paginates and filters with search', async () => {
    for (let i = 1; i <= 5; i++) {
      await service.create({
        title: `Post ${i}`,
        body: i === 5 ? 'needle' : 'x',
        published: false,
      });
    }

    const page = await service.findAll({ page: 2, perPage: 2 } as any);
    expect(page.count).toBe(5);
    expect(page.pages).toBe(3);
    expect(page.records).toHaveLength(2);

    const found = await service.findAll({
      page: 1,
      perPage: 10,
      search: 'needle',
    } as any);
    expect(found.count).toBe(1);
    expect(found.records[0].title).toBe('Post 5');
  });

  it('rolls back a transaction when a later write fails', async () => {
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.article.create({
          data: { articleId: 'tx-1', title: 'In tx', body: 'b' },
        });
        await tx.article.create({
          data: { articleId: 'tx-2', title: 'In tx', body: 'b' },
        });
      }),
    ).rejects.toMatchObject({ code: 'P2002' });

    expect(await prisma.article.count()).toBe(0);

    await prisma.$transaction(async (tx) => {
      await tx.article.create({
        data: { articleId: 'tx-3', title: 'Committed', body: 'b' },
      });
    });
    expect(await prisma.article.count()).toBe(1);
  });

  describe('exception mapping', () => {
    const filter = new PrismaClientExceptionFilter({} as any);
    const capture = async (fn: () => Promise<unknown>) => {
      try {
        await fn();
      } catch (e) {
        return e as Prisma.PrismaClientKnownRequestError;
      }
      throw new Error('expected a Prisma error');
    };

    it('maps a unique violation to 409 with the column name', async () => {
      await service.create({ title: 'Same', body: 'b', published: false });
      const error = await capture(() =>
        service.create({ title: 'Same', body: 'b', published: false }),
      );
      expect(error.code).toBe('P2002');
      expect(filter.catchClientKnownRequestError(error)).toEqual({
        statusCode: 409,
        message: 'title is already used',
      });
    });

    it('maps a missing record to 404', async () => {
      const error = await capture(() => service.remove('missing'));
      expect(error.code).toBe('P2025');
      expect(filter.catchClientKnownRequestError(error).statusCode).toBe(404);
    });

    it('maps a too-long value to 400 with the column name', async () => {
      const error = await capture(() =>
        prisma.article.create({
          data: { articleId: 'a'.repeat(41), title: 'Long', body: 'b' },
        }),
      );
      expect(error.code).toBe('P2000');
      expect(filter.catchClientKnownRequestError(error)).toEqual({
        statusCode: 400,
        message: 'update: articleId is too long!',
      });
    });
  });
});
