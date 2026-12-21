import { Router } from 'express';
import { uuidSchema } from '../../validation/common.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { exerciseProgressSchema } from './training.schemas.js';
import { createTrainingController } from './training.controller.js';

const exerciseParamSchema = uuidSchema.transform(exerciseId => ({
  exerciseId,
}));

export function createExerciseProgressRouter({ service, config }) {
  const router = Router();
  router.use(requireAuth(config));
  router.patch(
    '/:exerciseId/progress',
    validate(exerciseParamSchema, 'params'),
    validate(exerciseProgressSchema),
    createTrainingController(service).progress,
  );
  return router;
}
