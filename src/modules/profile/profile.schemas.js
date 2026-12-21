import { z } from 'zod';

export const profileUpdateSchema = z
  .object({
    displayName: z.string().trim().min(2).max(80).optional(),
    primaryRole: z
      .enum(['Batsman', 'Bowler', 'All-rounder', 'Wicketkeeper'])
      .optional(),
    battingStyle: z.enum(['Right-handed', 'Left-handed']).optional(),
    bowlingStyle: z
      .enum([
        'Right-arm fast',
        'Left-arm fast',
        'Right-arm medium',
        'Left-arm medium',
        'Off-spin',
        'Leg-spin',
        'Other',
      ])
      .optional(),
    skillLevel: z.enum(['Beginner', 'Intermediate', 'Advanced']).optional(),
    trainingDays: z.number().int().min(1).max(7).optional(),
    trainingMinutes: z.number().int().min(15).max(360).optional(),
  })
  .strict()
  .refine(
    value => Object.keys(value).length > 0,
    'Provide at least one profile field',
  );
