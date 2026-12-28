import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma/client';
import { createMariaDbAdapter } from '../src/prisma/prisma.service';
import { seedBaseData } from './seeding-helpers/base.seed';

async function main() {
  const prisma = new PrismaClient({
    adapter: createMariaDbAdapter(process.env.DATABASE_URL),
  });
  await seedBaseData(prisma);
  await prisma.$disconnect();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {});
