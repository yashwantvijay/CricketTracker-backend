import test from 'node:test';
import assert from 'node:assert/strict';
import { registerSchema } from '../src/modules/auth/auth.schemas.js';
import {
  sessionSchema,
  validateCompletedDrill,
  validateCompletedSession,
  validateDraftDrill,
} from '../src/modules/sessions/session.schemas.js';
import {
  battingMetrics,
  bowlingTotalsFromDeliveries,
  fieldingMetrics,
} from '../src/domain/metrics.js';
import { aggregateAnalytics } from '../src/modules/analytics/analytics.aggregate.js';
import { calculateTrainingProgress } from '../src/modules/training/training.service.js';

test('auth validation normalizes email and rejects short passwords', () => {
  const parsed = registerSchema.parse({
    displayName: 'Aarav',
    email: 'PLAYER@EXAMPLE.COM',
    password: 'practice123',
  });
  assert.equal(parsed.email, 'player@example.com');
  assert.equal(
    registerSchema.safeParse({
      displayName: 'Aarav',
      email: 'x@example.com',
      password: 'short',
    }).success,
    false,
  );
});

test('bowling summary requires non-negative integers and consistent completed counts', () => {
  const valid = {
    category: 'BOWLING',
    mode: 'SUMMARY',
    totalBalls: 12,
    onTargetBalls: 8,
    goodBalls: 6,
    looseBalls: 4,
    badBalls: 2,
  };
  assert.equal(validateCompletedDrill(valid), null);
  assert.equal(
    sessionSchema.safeParse({
      date: '2026-11-06',
      status: 'DRAFT',
      drills: [{ ...valid, goodBalls: -1 }],
    }).success,
    false,
  );
  assert.match(
    validateCompletedDrill({ ...valid, goodBalls: 5 }).message,
    /must equal/,
  );
  assert.match(
    validateCompletedDrill({ ...valid, onTargetBalls: 13 }).message,
    /cannot exceed/,
  );
  assert.match(
    validateCompletedDrill({
      ...valid,
      totalBalls: 0,
      onTargetBalls: 0,
      goodBalls: 0,
      looseBalls: 0,
      badBalls: 0,
    }).message,
    /positive/,
  );
});

test('detailed bowling metrics are derived from each delivery record', () => {
  const deliveries = [
    { deliveryNumber: 1, targetResult: 'ON_TARGET', quality: 'GOOD' },
    { deliveryNumber: 2, targetResult: 'OFF_TARGET', quality: 'LOOSE' },
    { deliveryNumber: 3, targetResult: 'ON_TARGET', quality: 'BAD' },
  ];
  assert.deepEqual(bowlingTotalsFromDeliveries(deliveries), {
    totalBalls: 3,
    onTargetBalls: 2,
    goodBalls: 1,
    looseBalls: 1,
    badBalls: 1,
    accuracy: 66.7,
    looseBallPercent: 33.3,
    badBallPercent: 33.3,
  });
  const duplicate = validateDraftDrill({
    category: 'BOWLING',
    mode: 'BALL_BY_BALL',
    deliveries: [deliveries[0], deliveries[0]],
  });
  assert.match(duplicate.message, /unique/);
  assert.equal(bowlingTotalsFromDeliveries([]).accuracy, null);
});

test('batting rate excludes no-shot balls and returns null for zero shots played', () => {
  assert.deepEqual(
    battingMetrics({
      goodShots: 4,
      looseShots: 3,
      badShots: 1,
      noShotBalls: 2,
    }),
    { shotsPlayed: 8, goodShotPercent: 50 },
  );
  assert.deepEqual(
    battingMetrics({
      goodShots: 0,
      looseShots: 0,
      badShots: 0,
      noShotBalls: 5,
    }),
    { shotsPlayed: 0, goodShotPercent: null },
  );
  assert.match(
    validateCompletedDrill({
      category: 'BATTING',
      ballsFaced: 10,
      goodShots: 4,
      looseShots: 3,
      badShots: 1,
      noShotBalls: 1,
      dismissals: 1,
    }).message,
    /equal ballsFaced/,
  );
});

test('fielding success percent uses attempts and is null for zero attempts', () => {
  assert.deepEqual(fieldingMetrics({ attempts: 5, successes: 4 }), {
    successPercent: 80,
  });
  assert.deepEqual(fieldingMetrics({ attempts: 0, successes: 0 }), {
    successPercent: null,
  });
  assert.match(
    validateCompletedDrill({
      category: 'FIELDING',
      fieldingType: 'CATCHING',
      attempts: 5,
      successes: 4,
      failures: 0,
    }).message,
    /equal attempts/,
  );
});

test('completed sessions require positive duration and completed drills', () => {
  const session = {
    date: '2026-11-06',
    durationMinutes: 45,
    status: 'COMPLETED',
    drills: [
      {
        category: 'FIELDING',
        fieldingType: 'CATCHING',
        attempts: 2,
        successes: 2,
        failures: 0,
      },
    ],
  };
  assert.equal(sessionSchema.safeParse(session).success, true);
  assert.equal(validateCompletedSession(session), null);
  assert.match(
    validateCompletedSession({ ...session, durationMinutes: 0 }).message,
    /positive/,
  );
  assert.equal(
    sessionSchema.safeParse({ ...session, date: '2026-02-31' }).success,
    false,
  );
});

test('analytics deduplicates session volume and weights percentages from counts', () => {
  const session = {
    id: 's1',
    status: 'COMPLETED',
    practiceDate: new Date('2026-11-05T00:00:00Z'),
    durationMinutes: 50,
    drills: [
      {
        category: 'BOWLING',
        bowlingMode: 'SUMMARY',
        totalBalls: 10,
        onTargetBalls: 5,
        goodBalls: 5,
        looseBalls: 3,
        badBalls: 2,
        deliveries: [],
      },
      {
        category: 'BOWLING',
        bowlingMode: 'BALL_BY_BALL',
        deliveries: [
          { targetResult: 'ON_TARGET', quality: 'GOOD' },
          { targetResult: 'OFF_TARGET', quality: 'LOOSE' },
        ],
      },
    ],
  };
  const result = aggregateAnalytics([session, session], {
    from: '2026-11-01',
    to: '2026-11-30',
    previousFrom: '2026-10-01',
    previousTo: '2026-10-31',
    category: 'BOWLING',
    groupBy: 'day',
  });
  assert.equal(result.sessions, 1);
  assert.equal(result.totalDrills, 2);
  assert.equal(result.practiceMinutes, 50);
  assert.equal(result.attempts, 12);
  assert.equal(result.onTarget, 6);
  assert.equal(result.accuracy, 50);
  assert.equal(result.trend.length, 1);
});

test('empty analytics periods return null rates and an empty trend', () => {
  const result = aggregateAnalytics([], {
    from: '2026-01-01',
    to: '2026-01-31',
    previousFrom: '2025-12-01',
    previousTo: '2025-12-31',
    category: 'FIELDING',
    groupBy: 'day',
  });
  assert.equal(result.successPercent, null);
  assert.deepEqual(result.trend, []);
  assert.equal(result.hasData, false);
});

test('training completion is unique per exercise and safe for empty plans', () => {
  assert.deepEqual(
    calculateTrainingProgress(['a', 'b', 'c'], ['a', 'a', 'b', 'outside']),
    {
      completed: 2,
      total: 3,
      percent: 66.7,
    },
  );
  assert.deepEqual(calculateTrainingProgress([], []), {
    completed: 0,
    total: 0,
    percent: 0,
  });
});
