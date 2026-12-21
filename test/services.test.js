import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { SessionService } from '../src/modules/sessions/session.service.js';
import { SessionRepository } from '../src/modules/sessions/session.repository.js';
import { TrainingService } from '../src/modules/training/training.service.js';

const authConfig = {
  accessTokenSecret: 'test-access-secret-that-is-at-least-32-characters',
  accessTokenTtl: '15m',
  refreshTokenTtlDays: 30,
  jwtIssuer: 'test-api',
  jwtAudience: 'test-client',
};

test('registration hashes passwords with Argon2id and returns no hash', async () => {
  let savedHash;
  const repository = {
    createUser: async input => {
      savedHash = input.passwordHash;
      return {
        id: 'player-1',
        email: input.email,
        passwordHash: input.passwordHash,
        profile: { displayName: input.displayName },
      };
    },
    createRefreshToken: async () => ({}),
  };
  const service = new AuthService({ repository, config: authConfig });
  const result = await service.register({
    displayName: 'Aarav Mehta',
    email: 'aarav@example.com',
    password: 'practice123',
  });
  assert.match(savedHash, /^\$argon2id\$/);
  assert.equal(Object.hasOwn(result.user, 'passwordHash'), false);
  assert.equal(Object.hasOwn(result.user, 'password'), false);
  assert.ok(result.tokens.refreshToken);
});

test('refresh issues a signed access token and rejects a used token', async () => {
  const repository = {
    rotateRefreshToken: async ({ tokenHash, nextToken }) => {
      assert.match(tokenHash, /^[a-f0-9]{64}$/);
      assert.match(nextToken.tokenHash, /^[a-f0-9]{64}$/);
      return { status: 'ROTATED', userId: 'player-1' };
    },
  };
  const service = new AuthService({ repository, config: authConfig });
  const rotated = await service.refresh('original-opaque-refresh-token-value');
  const claims = jwt.verify(rotated.accessToken, authConfig.accessTokenSecret, {
    issuer: 'test-api',
    audience: 'test-client',
  });
  assert.equal(claims.sub, 'player-1');
  assert.equal(claims.type, 'access');
  const reusedService = new AuthService({
    repository: { rotateRefreshToken: async () => ({ status: 'REUSED' }) },
    config: authConfig,
  });
  await assert.rejects(
    reusedService.refresh('old-token'),
    error => error.status === 401,
  );
});

test('session ownership is enforced when a repository finds no user-owned record', async () => {
  const repository = new SessionRepository({
    practiceSession: {
      findFirst: async ({ where }) => {
        assert.deepEqual(where, { id: 'session-b', userId: 'user-a' });
        return null;
      },
    },
  });
  const service = new SessionService({ repository });
  await assert.rejects(
    service.get('user-a', 'session-b'),
    error => error.status === 404,
  );
});

test('session completion passes strict validation into the repository transaction', async () => {
  const session = {
    id: 'session-1',
    date: '2026-11-06',
    durationMinutes: 30,
    status: 'DRAFT',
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
  let validatedInsideRepository = false;
  const repository = {
    complete: async (userId, id, validator) => {
      assert.equal(userId, 'player-1');
      assert.equal(id, session.id);
      assert.equal(validator(session), null);
      validatedInsideRepository = true;
      return { ...session, status: 'COMPLETED' };
    },
  };
  const result = await new SessionService({ repository }).complete(
    'player-1',
    session.id,
  );
  assert.equal(validatedInsideRepository, true);
  assert.equal(result.status, 'COMPLETED');
});

test('session completion refuses inconsistent drills before changing state', async () => {
  const session = {
    id: 'session-1',
    date: '2026-11-06',
    durationMinutes: 30,
    status: 'DRAFT',
    drills: [
      {
        category: 'FIELDING',
        fieldingType: 'CATCHING',
        attempts: 3,
        successes: 2,
        failures: 0,
      },
    ],
  };
  const repository = {
    complete: async (_userId, _id, validate) => {
      const issue = validate(session);
      if (issue) {
        const error = new Error(issue.message);
        error.status = 422;
        throw error;
      }
    },
  };
  await assert.rejects(
    new SessionService({ repository }).complete('player-1', session.id),
    /equal attempts/,
  );
});

test('training progress is scoped to a specific enrollment ID', async () => {
  const calls = [];
  const repository = {
    setProgress: async values => calls.push(values),
    currentByEnrollment: async (_userId, enrollmentId) => ({
      id: enrollmentId,
      completedExercises: ['exercise-1'],
    }),
  };
  const service = new TrainingService(repository);
  const result = await service.updateProgress('player-1', 'exercise-1', {
    enrollmentId: 'enrollment-2',
    completed: true,
  });
  assert.deepEqual(calls[0], {
    userId: 'player-1',
    enrollmentId: 'enrollment-2',
    exerciseId: 'exercise-1',
    completed: true,
  });
  assert.equal(result.id, 'enrollment-2');
});
