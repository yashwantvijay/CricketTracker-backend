import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import rateLimit from 'express-rate-limit';
import { randomUUID } from 'node:crypto';
import { HttpError } from './http/errors.js';
import { sendData } from './http/responses.js';
import { notFoundHandler, errorHandler } from './middleware/error-handler.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createProfileRouter } from './modules/profile/profile.routes.js';
import { createSessionRouter } from './modules/sessions/session.routes.js';
import { createAnalyticsRouter } from './modules/analytics/analytics.routes.js';
import { createDrillRouter } from './modules/drills/drill.routes.js';
import { createTrainingRouter } from './modules/training/training.routes.js';
import { createExerciseProgressRouter } from './modules/training/exercise-progress.routes.js';

export function createApp({ services, config, logger }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use(helmet());
  app.use(
    cors({
      credentials: true,
      origin(origin, callback) {
        if (!origin || config.corsOrigins.includes(origin))
          return callback(null, true);
        return callback(
          new HttpError(403, 'CORS_ORIGIN_DENIED', 'Origin is not allowed'),
        );
      },
    }),
  );
  app.use(
    pinoHttp({
      logger,
      genReqId: request =>
        String(request.headers['x-request-id'] || randomUUID()).slice(0, 100),
    }),
  );
  app.use(express.json({ limit: config.bodyLimit, strict: true }));
  app.use(
    express.urlencoded({
      extended: false,
      limit: config.bodyLimit,
      parameterLimit: 100,
    }),
  );

  app.get('/healthz', (_request, response) =>
    sendData(response, { status: 'ok', service: 'cricketiq-api' }),
  );

  const api = express.Router();
  api.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 300,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_request, _response, next) =>
        next(
          new HttpError(
            429,
            'RATE_LIMITED',
            'Too many requests; try again later',
          ),
        ),
    }),
  );
  api.use('/auth', createAuthRouter({ service: services.auth, config }));
  api.use(
    '/profile',
    createProfileRouter({ service: services.profile, config }),
  );
  api.use(
    '/sessions',
    createSessionRouter({ service: services.sessions, config }),
  );
  api.use(
    '/analytics',
    createAnalyticsRouter({ service: services.analytics, config }),
  );
  api.use('/drills', createDrillRouter({ service: services.drills, config }));
  api.use(
    '/training-plans',
    createTrainingRouter({ service: services.training, config }),
  );
  api.use(
    '/plan-exercises',
    createExerciseProgressRouter({ service: services.training, config }),
  );
  app.use('/api/v1', api);
  app.use(notFoundHandler);
  app.use((error, request, response, next) => {
    if (error?.type === 'entity.too.large')
      return next(
        new HttpError(
          413,
          'BODY_TOO_LARGE',
          'Request body exceeds the configured size limit',
        ),
      );
    if (error instanceof SyntaxError && 'body' in error)
      return next(
        new HttpError(400, 'INVALID_JSON', 'Request body is not valid JSON'),
      );
    return next(error);
  });
  app.use(errorHandler);
  return app;
}
