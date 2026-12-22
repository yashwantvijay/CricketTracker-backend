import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/create-app.js';
import { createLogger } from '../src/config/logger.js';

const config = {
  nodeEnv: 'test',
  port: 3000,
  accessTokenSecret: 'x'.repeat(40),
  accessTokenTtl: '15m',
  refreshTokenTtlDays: 30,
  jwtIssuer: 'test',
  jwtAudience: 'test',
  corsOrigins: [],
  trustProxy: 0,
  bodyLimit: '256kb',
  passwordResetProvider: 'none',
};
const services = {
  auth: {
    register: async user => ({
      user: { id: 'u1', email: user.email },
      tokens: { accessToken: 'access', refreshToken: 'refresh' },
    }),
    login: async () => ({
      user: { id: 'u1' },
      tokens: { accessToken: 'access', refreshToken: 'refresh' },
    }),
    refresh: async () => ({ accessToken: 'access', refreshToken: 'refresh2' }),
    logout: async () => ({ loggedOut: true }),
    logoutAll: async () => ({ loggedOut: true }),
    currentUser: async () => ({ id: 'u1' }),
  },
  profile: {
    get: async () => ({ id: 'u1' }),
    update: async () => ({ id: 'u1' }),
  },
  sessions: {
    create: async () => ({}),
    list: async () => ({ items: [], page: 1, pageSize: 20, total: 0 }),
    get: async () => ({}),
    update: async () => ({}),
    complete: async () => ({}),
    delete: async () => ({ deleted: true }),
  },
  analytics: { get: async () => ({ hasData: false }) },
  drills: {
    list: async () => ({ items: [], page: 1, pageSize: 20, total: 0 }),
    get: async () => ({}),
    create: async () => ({}),
    delete: async () => ({ deleted: true }),
  },
  training: {
    list: async () => ({ items: [], page: 1, pageSize: 20, total: 0 }),
    get: async () => ({}),
    start: async () => ({}),
    current: async () => null,
    updateProgress: async () => ({}),
  },
};
const app = createApp({ services, config, logger: createLogger('silent') });

test('success responses use the documented envelope', async () => {
  const response = await request(app).get('/healthz').expect(200);
  assert.deepEqual(response.body, {
    success: true,
    data: { status: 'ok', service: 'cricketiq-api' },
  });
});

test('authenticated session routes reject requests without an access token', async () => {
  const response = await request(app).get('/api/v1/sessions').expect(401);
  assert.equal(response.body.success, false);
  assert.equal(response.body.error.code, 'UNAUTHORIZED');
});

test('registration validates input and returns a standard success response', async () => {
  await request(app)
    .post('/api/v1/auth/register')
    .send({ displayName: 'Aarav', email: 'bad', password: 'short' })
    .expect(400);
  const response = await request(app)
    .post('/api/v1/auth/register')
    .send({
      displayName: 'Aarav',
      email: 'PLAYER@example.com',
      password: 'practice123',
    })
    .expect(201);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.user.email, 'player@example.com');
});

test('password recovery explicitly reports that no email is configured', async () => {
  const response = await request(app)
    .post('/api/v1/auth/forgot-password')
    .send({ email: 'player@example.com' })
    .expect(503);
  assert.equal(response.body.error.code, 'NOT_CONFIGURED');
  assert.match(response.body.error.message, /No email has been sent/);
});
