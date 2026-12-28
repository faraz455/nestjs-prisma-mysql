import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma/client';

export type PrismaServiceOptions = {
  url: string;
  logQueries: boolean;
  poolSize?: number;
};

export const DEFAULT_POOL_SIZE = 20;

/**
 * Builds the MariaDB driver adapter for a MySQL connection URL.
 * Prisma 7 removed the `datasources` option and the `connection_limit`
 * URL parameter, so the pool size is set on the adapter instead.
 */
export function createMariaDbAdapter(
  url: string,
  poolSize: number = DEFAULT_POOL_SIZE,
): PrismaMariaDb {
  const parsed = new URL(url);
  return new PrismaMariaDb({
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 3306,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: decodeURIComponent(parsed.pathname.replace(/^\//, '')),
    connectionLimit: poolSize,
  });
}

export class PrismaService extends PrismaClient {
  constructor(private options: PrismaServiceOptions) {
    super({
      adapter: createMariaDbAdapter(options.url, options.poolSize),
      log: [
        {
          emit: 'event',
          level: 'query',
        },
      ],
    });
  }

  async initService(): Promise<void> {
    await this.$connect();
    if (this.options.logQueries) {
      this.registerQueryLogger();
    }
  }

  registerQueryLogger() {
    this.$on('query', (e) => {
      console.log(
        '************************************************************',
      );
      console.log(
        `Query string: ${e.query}\nQuery parameters: ${e.params}\nQuery duration: ${e.duration}ms`,
      );
      console.log(
        '************************************************************\n',
      );
    });
  }
}
