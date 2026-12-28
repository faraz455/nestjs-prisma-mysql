## Prisma Integration

Prisma is a next-generation object-relational mapper (ORM) designed specifically for Node.js and TypeScript. It offers a streamlined and intuitive approach to interacting with databases, making your development experience more efficient and enjoyable.

### Key Benefits of Prisma

- **Intuitive data model**: Define your database schema using a concise and human-readable syntax.
- **Automated migrations**: Effortlessly manage database schema changes through automated migrations.
- **Type-safety and auto-completion**: Benefit from TypeScript's inherent type-safety and auto-completion features, simplifying query development and reducing errors.

### Prisma Setup

This project utilizes yarn to manage dependencies. Running `yarn install` will automatically install both Prisma and its client library as defined in the package.json file. However, if you prefer manual installation, you can use the following commands:

```bash
$ yarn add -E prisma@7.10.1 @prisma/client@7.10.1 @prisma/adapter-mariadb@7.10.1
```

Keep `prisma`, `@prisma/client`, and `@prisma/adapter-mariadb` on the same exact version.

To apply all the current migrations located in the prisma/migrations folder to your MySQL database.

```bash
$ yarn prisma migrate deploy
```

This ensures that the database schema reflects the latest changes defined in your Prisma models.

Set `DATABASE_URL` in your local `.env` file first. The Prisma CLI reads it through `prisma.config.ts`. Execute below command to generate the Prisma client. This client serves as an interface for interacting with your database, allowing you to perform queries and data manipulation operations.

```bash
$ yarn prisma generate
```

The client is generated into `src/generated/prisma`. This folder is not committed. Run `yarn prisma generate` after every install and every schema change, before `yarn build`, `yarn test`, or `yarn data:seed`. Import the client from `src/generated/prisma/client`, not from `@prisma/client`.

By following these steps, you'll successfully set up Prisma and its client, enabling you to seamlessly interact with your MySQL database within the project.

### Version 7 setup

The project runs on Prisma 7.10.1 with the MariaDB driver adapter (`@prisma/adapter-mariadb`). This adapter also connects to MySQL.

- `prisma.config.ts` holds the CLI settings: schema folder, migrations path, and the datasource URL (`DATABASE_URL` from `.env`). The `url` field is no longer in `schema.prisma`.
- The generator is `prisma-client` with `moduleFormat = "cjs"` and output `src/generated/prisma`.
- `PrismaService` (`src/prisma/prisma.service.ts`) builds one client per tenant. It parses the tenant URL and gives the adapter the host, port, user, password, database, and `connectionLimit`. The pool size is 20, the same value that `connection_limit=20` set before. The `datasources` option and the `connection_limit` URL parameter do not exist in Prisma 7.
- `yarn data:seed` builds its client with the same adapter from `DATABASE_URL`.
- Query logging still uses `$on('query')` and runs only when `LOG_QUERIES=1`.

#### Changes from Prisma 5.18 to 7.10

- The `prismaSchemaFolder` and `relationJoins` preview features are stable. They were removed from the generator.
- `datasource.url` moved from the schema to `prisma.config.ts`.
- Generator `prisma-client-js` was replaced by `prisma-client` with a required `output` path.
- Clients need a driver adapter. The Rust query engine is no longer used.
- The CLI no longer loads `.env` itself. `prisma.config.ts` imports `dotenv/config`.
- Error classes (`Prisma.PrismaClientKnownRequestError`, `Prisma.PrismaClientValidationError`) and the codes P2000, P2002, P2003, P2014, P2022, and P2025 are unchanged. They are imported from the generated client.
- Node.js 20.19+, 22.12+, or 24+ is required.

#### Why not Prisma 8

The `prisma` CLI has a stable 8.0.1 release. `@prisma/client` and `@prisma/adapter-mariadb` have no stable 8.x release yet. Only release candidates exist for the client. The versions must match, so the project stays on the latest stable 7.x. Move to 8.x when all three packages are stable. Read the 8.0 release notes first.

#### Upgrading an existing environment

1. Pull the code and run `yarn install`.
2. Keep `DATABASE_URL` in `.env`. Keep tenant sections in `env.conf` unchanged.
3. Run `yarn prisma generate`.
4. Run `yarn prisma migrate deploy`. No new migration is added by this upgrade, and the applied migrations are unchanged.
5. Run `yarn build` and restart the app.

Review the pool settings before you deploy. The adapter pool (the `mariadb` driver) has its own defaults for timeouts. These can differ from the Prisma 5 query engine pool.

### Aditional Resources

- [Prisma playground](https://playground.prisma.io/) - Practice your Prisma queries and migrations in an interactive environment.
- [Primsa Documentation](https://www.prisma.io/docs/orm/overview/introduction/what-is-prisma) - Dive deeper into Prisma functionalities with the comprehensive official documentation.
