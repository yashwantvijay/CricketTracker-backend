import express from 'express';
import 'dotenv/config';
import { loadConfig } from './config/env.js';
import { createLogger } from './config/logger.js';
import { createPrismaClient } from './db/prisma.js';
import { createServices } from './modules/services.js';
import { createApp } from './create-app.js';

// A module-level client is reused while a serverless instance remains warm.
// Prisma connects lazily on the first query in the Function runtime.
export const config = loadConfig();
export const logger = createLogger(config.logLevel);
export const prisma = createPrismaClient(config.databaseUrl);
export const app = createApp({ app: express(), services: createServices({ prisma, config }), config, logger });

export default app;
