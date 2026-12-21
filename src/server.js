import 'dotenv/config';
import { app, config, logger, prisma } from './index.js';

try {
  await prisma.$connect();
} catch (error) {
  logger.error(
    { errorName: error.name, code: error.code },
    'PostgreSQL connection failed; API was not started',
  );
  process.exitCode = 1;
  await prisma.$disconnect().catch(() => {});
  process.exit();
}

const server = app.listen(config.port, () =>
  logger.info({ port: config.port }, 'CricketIQ API listening'),
);

async function shutdown(signal) {
  logger.info({ signal }, 'Shutting down');
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
