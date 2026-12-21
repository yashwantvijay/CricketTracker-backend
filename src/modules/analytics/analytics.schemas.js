import { z } from 'zod';
import { dateStringSchema, uuidSchema } from '../../validation/common.js';

export const analyticsQuerySchema = z
  .object({
    from: dateStringSchema.optional(),
    to: dateStringSchema.optional(),
    drillDefinitionId: uuidSchema.optional(),
    groupBy: z.enum(['day', 'week', 'month']).optional(),
  })
  .strict()
  .refine(value => !value.from || !value.to || value.from <= value.to, {
    path: ['to'],
    message: 'to must be on or after from',
  });
