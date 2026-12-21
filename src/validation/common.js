import { z } from 'zod';

export const uuidSchema = z.string().uuid();
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(value => {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, 'Must be a real date in YYYY-MM-DD format');

export function dateRangeSchema(query) {
  const range = z
    .object({
      from: dateStringSchema.optional(),
      to: dateStringSchema.optional(),
    })
    .parse(query);
  if (range.from && range.to && range.from > range.to) {
    throw new z.ZodError([
      { code: 'custom', path: ['to'], message: 'to must be on or after from' },
    ]);
  }
  return range;
}
