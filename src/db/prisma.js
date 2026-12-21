import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

export function createPrismaClient(databaseUrl) {
  // Keep per-instance connections bounded when multiple Vercel Functions
  // scale out. Use a pooled PostgreSQL URL for production deployments.
  const adapter = new PrismaPg({
    connectionString: databaseUrl,
    max: 3,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
  });
  return new PrismaClient({ adapter });
}
