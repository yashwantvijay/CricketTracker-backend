import { z } from 'zod';
import {
  dateStringSchema,
  paginationSchema,
  uuidSchema,
} from '../../validation/common.js';

const count = z.number().int().nonnegative().max(2_147_483_647);
const drillName = z.string().trim().min(1).max(120).optional();
const definitionId = uuidSchema.optional();
const bowlingSummarySchema = z
  .object({
    category: z.literal('BOWLING'),
    mode: z.literal('SUMMARY'),
    name: drillName,
    drillDefinitionId: definitionId,
    totalBalls: count.optional(),
    onTargetBalls: count.optional(),
    goodBalls: count.optional(),
    looseBalls: count.optional(),
    badBalls: count.optional(),
  })
  .strict();
const deliverySchema = z
  .object({
    deliveryNumber: z.number().int().positive().max(2_147_483_647),
    targetResult: z.enum(['ON_TARGET', 'OFF_TARGET']),
    quality: z.enum(['GOOD', 'LOOSE', 'BAD']),
    notes: z.string().max(500).optional(),
  })
  .strict();
const bowlingDetailedSchema = z
  .object({
    category: z.literal('BOWLING'),
    mode: z.literal('BALL_BY_BALL'),
    name: drillName,
    drillDefinitionId: definitionId,
    deliveries: z.array(deliverySchema).max(1000).optional(),
  })
  .strict();
const battingSchema = z
  .object({
    category: z.literal('BATTING'),
    name: drillName,
    drillDefinitionId: definitionId,
    ballsFaced: count.optional(),
    goodShots: count.optional(),
    looseShots: count.optional(),
    badShots: count.optional(),
    noShotBalls: count.optional(),
    dismissals: count.optional(),
  })
  .strict();
const fieldingSchema = z
  .object({
    category: z.literal('FIELDING'),
    fieldingType: z.enum(['CATCHING', 'GROUND_FIELDING', 'THROWING']),
    name: drillName,
    drillDefinitionId: definitionId,
    attempts: count.optional(),
    successes: count.optional(),
    failures: count.optional(),
  })
  .strict();

export const drillSchema = z.discriminatedUnion('category', [
  z.discriminatedUnion('mode', [bowlingSummarySchema, bowlingDetailedSchema]),
  battingSchema,
  fieldingSchema,
]);

export const sessionSchema = z
  .object({
    date: dateStringSchema,
    durationMinutes: z.number().int().min(0).max(1440).optional(),
    notes: z.string().max(2000).optional(),
    status: z.enum(['DRAFT', 'COMPLETED']).default('DRAFT'),
    drills: z.array(drillSchema).max(50).default([]),
  })
  .strict();

export const sessionListSchema = paginationSchema
  .extend({
    from: dateStringSchema.optional(),
    to: dateStringSchema.optional(),
    category: z.enum(['BOWLING', 'BATTING', 'FIELDING']).optional(),
    drillDefinitionId: uuidSchema.optional(),
    sort: z.enum(['practiceDate', 'createdAt']).default('practiceDate'),
    order: z.enum(['asc', 'desc']).default('desc'),
  })
  .refine(value => !value.from || !value.to || value.from <= value.to, {
    path: ['to'],
    message: 'to must be on or after from',
  });

export function validateDraftDrill(drill) {
  if (
    drill.category === 'BOWLING' &&
    drill.mode === 'SUMMARY' &&
    drill.onTargetBalls !== undefined &&
    drill.totalBalls !== undefined &&
    drill.onTargetBalls > drill.totalBalls
  ) {
    return {
      path: 'onTargetBalls',
      message: 'onTargetBalls cannot exceed totalBalls',
    };
  }
  if (drill.category === 'BOWLING' && drill.mode === 'BALL_BY_BALL') {
    const numbers = (drill.deliveries || []).map(
      delivery => delivery.deliveryNumber,
    );
    if (new Set(numbers).size !== numbers.length)
      return {
        path: 'deliveries',
        message: 'deliveryNumber values must be unique within a drill',
      };
  }
  if (
    drill.category === 'BATTING' &&
    drill.ballsFaced !== undefined &&
    drill.dismissals !== undefined &&
    drill.dismissals > drill.ballsFaced
  ) {
    return {
      path: 'dismissals',
      message: 'dismissals cannot exceed ballsFaced',
    };
  }
  if (
    drill.category === 'FIELDING' &&
    drill.attempts !== undefined &&
    ((drill.successes !== undefined && drill.successes > drill.attempts) ||
      (drill.failures !== undefined && drill.failures > drill.attempts))
  ) {
    const field = drill.successes > drill.attempts ? 'successes' : 'failures';
    return { path: field, message: `${field} cannot exceed attempts` };
  }
  return null;
}

export function validateCompletedDrill(drill) {
  const draftIssue = validateDraftDrill(drill);
  if (draftIssue) return draftIssue;
  const requiredCounts = (keys, values) =>
    keys.find(key => values[key] === undefined) || null;
  if (drill.category === 'BOWLING' && drill.mode === 'SUMMARY') {
    const keys = [
      'totalBalls',
      'onTargetBalls',
      'goodBalls',
      'looseBalls',
      'badBalls',
    ];
    const missing = requiredCounts(keys, drill);
    if (missing)
      return {
        path: missing,
        message: `${missing} is required to complete this drill`,
      };
    if (drill.totalBalls <= 0)
      return {
        path: 'totalBalls',
        message: 'totalBalls must be positive for a completed drill',
      };
    if (
      drill.goodBalls + drill.looseBalls + drill.badBalls !==
      drill.totalBalls
    )
      return {
        path: 'goodBalls',
        message: 'goodBalls + looseBalls + badBalls must equal totalBalls',
      };
  }
  if (
    drill.category === 'BOWLING' &&
    drill.mode === 'BALL_BY_BALL' &&
    !drill.deliveries?.length
  ) {
    return {
      path: 'deliveries',
      message: 'A completed detailed bowling drill needs at least one delivery',
    };
  }
  if (drill.category === 'BATTING') {
    const keys = [
      'ballsFaced',
      'goodShots',
      'looseShots',
      'badShots',
      'noShotBalls',
      'dismissals',
    ];
    const missing = requiredCounts(keys, drill);
    if (missing)
      return {
        path: missing,
        message: `${missing} is required to complete this drill`,
      };
    if (drill.ballsFaced <= 0)
      return {
        path: 'ballsFaced',
        message: 'ballsFaced must be positive for a completed drill',
      };
    if (
      drill.goodShots +
        drill.looseShots +
        drill.badShots +
        drill.noShotBalls !==
      drill.ballsFaced
    )
      return {
        path: 'ballsFaced',
        message: 'shot results plus noShotBalls must equal ballsFaced',
      };
  }
  if (drill.category === 'FIELDING') {
    const keys = ['attempts', 'successes', 'failures'];
    const missing = requiredCounts(keys, drill);
    if (missing)
      return {
        path: missing,
        message: `${missing} is required to complete this drill`,
      };
    if (drill.attempts <= 0)
      return {
        path: 'attempts',
        message: 'attempts must be positive for a completed drill',
      };
    if (drill.successes + drill.failures !== drill.attempts)
      return {
        path: 'attempts',
        message: 'successes + failures must equal attempts',
      };
  }
  return null;
}

export function validateCompletedSession(session) {
  if (
    !Number.isInteger(session.durationMinutes) ||
    session.durationMinutes <= 0
  )
    return {
      path: 'durationMinutes',
      message: 'durationMinutes must be positive for a completed session',
    };
  if (session.drills.length === 0)
    return {
      path: 'drills',
      message: 'A completed session needs at least one drill',
    };
  for (let index = 0; index < session.drills.length; index += 1) {
    const issue = validateCompletedDrill(session.drills[index]);
    if (issue)
      return { path: `drills.${index}.${issue.path}`, message: issue.message };
  }
  return null;
}
