# CricketIQ database requirements and implementation notes

The API requirements are specified in [API_CONTRACT.md](./API_CONTRACT.md). PostgreSQL 15+ and Prisma ORM 7.10.1 are used. The current implementation supports UUID user identities, hashed rotating refresh tokens, user-owned sessions, reusable drill definitions, transactional session drill creation, delivery rows, and reusable training plans/enrollments/progress.

The initial migration is `prisma/migrations/20261106000000_initial/migration.sql`. PostgreSQL CHECK constraints enforce simple value bounds; API services enforce completion equality, ownership and cross-row enrollment membership. See [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) for the table-by-table inventory and indexes.

## Compatibility decision

The existing API repositories store a session drill and its category-specific summary in one `Drill` row, with deliveries in `BowlingDelivery`. Therefore, the requested physical tables named `session_drills`, `bowling_metrics`, `batting_metrics`, and `fielding_metrics` are currently represented by `Drill` rather than four separate tables. Splitting them requires refactoring session serialization, analytics queries, and repository writes together. The API contract has not changed.

## Database and environment

Use `cricketiq_db` with a dedicated non-superuser role. Keep `DATABASE_URL` and application secrets in the ignored `.env` file. A separate `cricketiq_test_db` must be used for destructive/integration tests. PostgreSQL installation and actual migration application remain deployment prerequisites; this repository work does not install system software or create credentials.

## Transactions and data safety

- Registration nests user and profile creation in one Prisma insert.
- Refresh rotation and reuse detection run in serializable transactions.
- Session creation/replacement and all nested drills/deliveries are transactional.
- Session completion checks status and request-level business rules before updating.
- Plan restart abandons the prior active run and creates a fresh enrollment transactionally.
- Progress writes are enrollment-scoped and completion updates happen transactionally.
- Definitions are never cascade-deleted by removing sessions. A migration trigger blocks deleting used system definitions.

Run `npm run prisma:validate`, `npm run prisma:generate`, `npm run prisma:deploy`, and `npm run db:seed` after PostgreSQL is configured. Migration history, not `db push`, is the schema source of truth.
