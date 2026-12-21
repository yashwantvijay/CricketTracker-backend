import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { HttpError } from '../../http/errors.js';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/auth.js';
import {
  registerSchema,
  loginSchema,
  refreshSchema,
  forgotPasswordSchema,
} from './auth.schemas.js';
import { createAuthController } from './auth.controller.js';

const limiter = options =>
  rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    ...options,
    handler: (_request, _response, next) =>
      next(
        new HttpError(
          429,
          'RATE_LIMITED',
          'Too many requests; try again later',
        ),
      ),
  });

export function createAuthRouter({ service, config }) {
  const router = Router();
  const controller = createAuthController({
    service,
    forgotPasswordProvider: config.passwordResetProvider,
  });
  const authenticate = requireAuth(config);
  const loginLimiter = limiter({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
  });
  const refreshLimiter = limiter({ windowMs: 15 * 60 * 1000, limit: 60 });
  const recoveryLimiter = limiter({ windowMs: 60 * 60 * 1000, limit: 5 });

  router.post('/register', validate(registerSchema), controller.register);
  router.post('/login', loginLimiter, validate(loginSchema), controller.login);
  router.post(
    '/refresh',
    refreshLimiter,
    validate(refreshSchema),
    controller.refresh,
  );
  router.post(
    '/logout',
    authenticate,
    validate(refreshSchema),
    controller.logout,
  );
  router.post('/logout-all', authenticate, controller.logoutAll);
  router.get('/me', authenticate, controller.current);
  router.post(
    '/forgot-password',
    recoveryLimiter,
    validate(forgotPasswordSchema),
    controller.forgotPassword,
  );
  return router;
}
