import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { profileUpdateSchema } from './profile.schemas.js';
import { createProfileController } from './profile.controller.js';

export function createProfileRouter({ service, config }) {
  const router = Router();
  const controller = createProfileController(service);
  router.use(requireAuth(config));
  router.get('/me', controller.get);
  router.put('/me', validate(profileUpdateSchema), controller.update);
  return router;
}
