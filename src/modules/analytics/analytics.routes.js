import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { analyticsQuerySchema } from './analytics.schemas.js';
import { createAnalyticsController } from './analytics.controller.js';

export function createAnalyticsRouter({ service, config }) {
  const router = Router();
  const controller = createAnalyticsController(service);
  router.use(requireAuth(config), validate(analyticsQuerySchema, 'query'));
  router.get('/overview', controller.overview);
  router.get('/bowling', controller.bowling);
  router.get('/batting', controller.batting);
  router.get('/fielding', controller.fielding);
  return router;
}
