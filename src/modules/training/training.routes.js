import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  trainingPlanIdSchema,
  trainingPlanListSchema,
} from './training.schemas.js';
import { createTrainingController } from './training.controller.js';

export function createTrainingRouter({ service, config }) {
  const router = Router();
  const controller = createTrainingController(service);
  router.use(requireAuth(config));
  router.get('/', validate(trainingPlanListSchema, 'query'), controller.list);
  router.get('/current', controller.current);
  router.get('/:id', validate(trainingPlanIdSchema, 'params'), controller.get);
  router.post(
    '/:id/start',
    validate(trainingPlanIdSchema, 'params'),
    controller.start,
  );
  return router;
}
