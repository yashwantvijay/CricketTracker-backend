import { z } from 'zod';
import { paginationSchema, uuidSchema } from '../../validation/common.js';

export const trainingPlanListSchema = paginationSchema.extend({
  level: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
});
export const trainingPlanIdSchema = z.object({ id: uuidSchema });
export const exerciseProgressSchema = z
  .object({
    enrollmentId: uuidSchema,
    completed: z.boolean(),
  })
  .strict();
