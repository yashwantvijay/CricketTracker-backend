# CricketIQ API

Modular JavaScript/ESM REST API for CricketIQ. It uses Express 5, PostgreSQL through Prisma ORM 7 and its `pg` driver adapter, Zod 4, Argon2id password hashes, short-lived JWT access tokens and rotating opaque refresh tokens.

## Requirements

- Node.js 22.12 or newer (Node 24 LTS is a suitable choice).
- PostgreSQL 15 or newer (a hosted, pooled instance for deployment).
- Prisma ORM 7.10.1 is pinned in the lockfile.

## Configure and run

From this folder:

```powershell
Copy-Item .env.example .env
```

Edit `.env`. Set a real PostgreSQL `DATABASE_URL` and generate a fresh secret for `ACCESS_TOKEN_SECRET` (at least 32 characters). Do not commit `.env`.

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
npm install
npm run prisma:generate
```

The PostgreSQL schema and initial Prisma migration are committed. Follow [DATABASE_SETUP.md](./DATABASE_SETUP.md) to install/configure PostgreSQL, then apply the migration and seed the starter library:

```powershell
npm run prisma:deploy
npm run db:seed
npm run dev
```

Use `npm run prisma:migrate -- --name descriptive_change` for local schema changes. See [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) for tables, relationships, indexes, and constraint ownership.

The server validates its environment and connects to PostgreSQL before listening. If configuration or the database connection fails, it exits with an error; it does not fall back to memory storage. `GET /healthz` reports process health only and does not claim database health.

## Tests

```powershell
npm test
npm run test:db
```

`npm test` runs business-rule and HTTP tests with injected repositories; it does not require PostgreSQL. `npm run test:db` checks connectivity and required migrated tables when `TEST_DATABASE_URL` points to the dedicated `cricketiq_test_db`; otherwise it skips safely. Broader database behavior tests still require a configured PostgreSQL test instance.

## Mobile connection

The API is mounted under `/api/v1`. React Native should set `CRICKETIQ_API_MODE=api` and `CRICKETIQ_API_BASE_URL` in the mobile app's `.env`. For an Android emulator use `http://10.0.2.2:3000`. For a physical USB-connected device, use `adb reverse tcp:3000 tcp:3000` and `http://127.0.0.1:3000`, or use a reachable computer LAN IP and allow that port through the development firewall. Use HTTPS outside local development.

Mobile response-envelope unwrapping and request/response enum mapping are implemented in the React Native API adapter. See [`API_CONTRACT.md`](./API_CONTRACT.md) and [`DATABASE_REQUIREMENTS.md`](./DATABASE_REQUIREMENTS.md) for backend contracts.

## Deploy to Vercel

The separate `src/index.js` entrypoint exports the Express application for Vercel Functions. Local `npm start` continues to use `src/server.js`. The Vercel build runs `npm run build` to generate Prisma Client.

1. Provision hosted PostgreSQL with a pooled connection URL. The local `localhost` URL in `.env` cannot be used by Vercel. Choose a region close to the Vercel Function region.
2. In the backend Vercel project, set `DATABASE_URL` to that pooled URL, `ACCESS_TOKEN_SECRET` to a fresh random value of at least 32 characters, `CORS_ORIGINS=https://crickettracker-web.vercel.app`, `NODE_ENV=production`, and the other settings from `.env.example` as needed. Never use the development JWT secret in production.
3. Apply schema migrations (`npm run prisma:deploy`) and seed published training plans (`npm run db:seed`) using the hosted database URL from a trusted terminal. Do this before admitting user traffic; do not run migrations on every Function request.
4. Deploy this repository as a separate Vercel project. Confirm `GET /healthz` returns 200 and sign-up/session flows work against the hosted database.
5. In the web Vercel project, set `VITE_DATA_MODE=api` and `VITE_API_BASE_URL` to the backend project's HTTPS origin (without `/api/v1`) for **Production**, then redeploy the web project. Vite variables are compiled into the browser bundle, so changing them requires a new build.

The backend uses a small PostgreSQL pool per warm Function instance; a database-side pooler is still recommended. The web frontend and backend must both use HTTPS. The API's password-recovery endpoint remains unavailable until an email provider is implemented.

## Folder layout

- `src/modules/*`: feature routes, controllers, services, repositories and validation.
- `src/http` and `src/middleware`: response/error handling, authentication, validation and security middleware.
- `src/db`: Prisma Client creation with the PostgreSQL adapter.
- `src/domain`: reusable metric calculations.
- `prisma`: provisional schema and idempotent system-data seed script.
- `test`: database-independent tests and an explicitly skipped-unless-configured PostgreSQL check.
