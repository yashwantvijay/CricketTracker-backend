import test from 'node:test';

const url = process.env.TEST_DATABASE_URL;

if (url) {
  const databaseName = new URL(url).pathname.replace(/^\//, '');
  if (databaseName !== 'cricketiq_test_db') {
    throw new Error(
      'TEST_DATABASE_URL must target the dedicated cricketiq_test_db database',
    );
  }
}

test(
  'PostgreSQL Prisma connection and migrated schema (requires TEST_DATABASE_URL)',
  {
    skip:
      !url &&
      'TEST_DATABASE_URL is not configured; no database connection was attempted',
  },
  async () => {
    const { createPrismaClient } = await import('../../src/db/prisma.js');
    const prisma = createPrismaClient(url);
    try {
      await prisma.$connect();
      const rows = await prisma.$queryRaw`SELECT 1::int AS ok`;
      if (rows[0]?.ok !== 1)
        throw new Error(
          'PostgreSQL health query returned an unexpected result',
        );
      const tables = await prisma.$queryRaw`
        SELECT
          to_regclass('public."User"')::text AS user_table,
          to_regclass('public."PracticeSession"')::text AS session_table,
          to_regclass('public."TrainingPlan"')::text AS plan_table
      `;
      if (!tables[0]?.user_table || !tables[0]?.session_table || !tables[0]?.plan_table)
        throw new Error('Expected migrated CricketIQ tables were not found');
    } finally {
      await prisma.$disconnect();
    }
  },
);
