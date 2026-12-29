## Upgrade from Prisma 5.18 to Prisma 7.10

This note lists what changed and the steps to take on an existing checkout.

### Version choice

`prisma` and `@prisma/client` are pinned to `7.10.1`. This is the latest version where the CLI, the client, and the MySQL driver adapter are published together. The `prisma` 8.x CLI on npm does not ship a matching `@prisma/client` or a MySQL adapter yet. Move to 8.x when it does.

### What changed

- `prisma` and `@prisma/client` are `7.10.1`. New packages: `@prisma/adapter-mariadb` (`7.10.1`) and `dotenv`.
- `prisma/schema/schema.prisma`: the `url` line is removed from `datasource db`. The `relationJoins` and `prismaSchemaFolder` preview flags are removed, because both are now stable.
- `prisma.config.ts` is new. It sets the schema folder, the migrations folder, and the datasource URL from `DATABASE_URL`.
- `PrismaService` passes a `PrismaMariaDb` adapter instead of `datasources.db.url`. Each tenant still gets its own client and pool.
- Tenant URLs use `connectionLimit=20` instead of `connection_limit=20`.
- `prisma/seed.ts` builds its client with the same adapter.
- `PrismaClientExceptionFilter` reads error details from `meta.driverAdapterError.cause` when the flat `meta` keys are missing. This keeps the `P2000`, `P2002`, `P2003`, and `P2022` messages the same.
- Jest maps the `src/*` import alias to `src/`.
- Models, relations, indexes, data, and the applied migration are unchanged.

### Steps

1. Use Node.js 22.18 or later.
2. Run `yarn install`.
3. Make sure `.env` has `DATABASE_URL`. Do not commit it.
4. Run `yarn prisma validate` and `yarn prisma generate`.
5. Run `yarn prisma migrate status`. Use `yarn prisma migrate deploy` on a database that is behind. No new migration is needed. Never run `migrate reset` on a database with data.
6. To check for drift, run `yarn prisma migrate diff --from-config-datasource --to-schema prisma/schema --exit-code`.
7. Run `yarn build` and `yarn test`.
8. If `env.conf` has a `connection_limit` value in a custom URL, rename it to `connectionLimit`.

### Query logging

`LOG_QUERIES=1` still prints each query, its parameters, and its duration through `$on('query')`.
