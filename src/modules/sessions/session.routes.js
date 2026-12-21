import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { uuidSchema } from '../../validation/common.js';
import { sessionListSchema, sessionSchema } from './session.schemas.js';
import { createSessionController } from './session.controller.js';

const idSchema = uuidSchema.transform(id => ({ id }));

export function createSessionRouter({ service, config }) {
  const router = Router();
  const controller = createSessionController(service);
  router.use(requireAuth(config));
  router.post('/', validate(sessionSchema), controller.create);
  router.get('/', validate(sessionListSchema, 'query'), controller.list);
  router.get('/:id', validate(idSchema, 'params'), controller.get);
  router.put(
    '/:id',
    validate(idSchema, 'params'),
    validate(sessionSchema),
    controller.update,
  );
  router.post(
    '/:id/complete',
    validate(idSchema, 'params'),
    controller.complete,
  );
  router.delete('/:id', validate(idSchema, 'params'), controller.delete);
  return router;
}
