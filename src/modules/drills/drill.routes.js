import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  drillDefinitionCreateSchema,
  drillDefinitionQuerySchema,
  drillDefinitionIdSchema,
} from './drill.schemas.js';
import { createDrillController } from './drill.controller.js';

export function createDrillRouter({ service, config }) {
  const router = Router();
  const controller = createDrillController(service);
  router.use(requireAuth(config));
  router.get(
    '/',
    validate(drillDefinitionQuerySchema, 'query'),
    controller.list,
  );
  router.post('/', validate(drillDefinitionCreateSchema), controller.create);
  router.get(
    '/:id',
    validate(drillDefinitionIdSchema, 'params'),
    controller.get,
  );
  router.delete(
    '/:id',
    validate(drillDefinitionIdSchema, 'params'),
    controller.delete,
  );
  return router;
}
