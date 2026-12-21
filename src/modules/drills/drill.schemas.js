import { z } from 'zod';
import { paginationSchema, uuidSchema } from '../../validation/common.js';

export const drillDefinitionQuerySchema = paginationSchema.extend({
  category: z.enum(['BOWLING', 'BATTING', 'FIELDING']).optional(),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
  search: z.string().trim().max(100).optional(),
});

export const drillDefinitionCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    category: z.enum(['BOWLING', 'BATTING', 'FIELDING']),
    description: z.string().max(1000).optional(),
    difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
  })
  .strict();

export const drillDefinitionIdSchema = z.object({ id: uuidSchema });
