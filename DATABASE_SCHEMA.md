# CricketIQ database schema

The schema preserves the current `/api/v1` contract and Prisma repository model. It models each practice drill in a common `Drill` table with nullable category-specific measurements, and stores ball-by-ball bowling rows in `BowlingDelivery`. This lets the existing API return a single ordered drill list without changing mobile payloads. The requirements' separate `session_drills`, `bowling_metrics`, `batting_metrics`, and `fielding_metrics` tables are therefore represented in `Drill` today rather than implemented as separate physical tables; splitting those entities would require a coordinated repository and API mapping migration.

Prisma enum values use canonical uppercase API values. Profile values are mapped to the mobile display strings by services. PostgreSQL identifiers use Prisma's current model names; see [schema.prisma](./prisma/schema.prisma).

## Tables and ownership

| Table | Purpose and ownership |
| --- | --- |
| `User` | Login identity, unique email, password hash. Owns profile, refresh tokens, sessions, custom drills, and enrollments. |
| `PlayerProfile` | One profile per user; onboarding fields are nullable. `userId` is both primary key and cascading FK. |
| `RefreshToken` | Hashed rotating token, family, expiry/revocation and replacement link data. Never store a raw refresh token. |
| `PracticeSession` | User-owned date, optional duration/notes and draft/completed status. |
| `DrillDefinition` | Shared system drill (`ownerId` null) or player-owned custom drill; stable unique `systemKey` supports seed upserts. |
| `Drill` | Session-specific drill and optional snapshot/display name, category, bowling/batting/fielding values. Definition FK uses `SET NULL`, so session history survives definition deletion. |
| `BowlingDelivery` | One ball-by-ball result, unique delivery number within its drill. |
| `TrainingPlan` | Published system plan catalog with stable unique code, level and duration. |
| `TrainingPlanDay` | Ordered plan day; can mark recovery days with `isRestDay`. |
| `TrainingPlanExercise` | Ordered exercise with description, duration/repetition targets, instructions and optional shared drill definition. |
| `PlanEnrollment` | A user's run through a plan. Every restart gets a new row; plan deletion is restricted. |
| `ExerciseProgress` | Completion of one stable exercise within one enrollment. |

## Relationships and delete behavior

- User → profile is one-to-one; deleting a user cascades to their profile, tokens, sessions, custom definitions, and enrollments.
- Session → drills → deliveries cascades because those rows are owned by the session. Definition references are `SET NULL`, never cascade into shared definitions.
- A system drill referenced from a session is protected by a PostgreSQL delete trigger. Custom drill definitions are user-owned; deleting one preserves historical drills by nulling the reference.
- Plan → days → exercises cascades. Enrollment → progress cascades. Plan deletion is restricted when an enrollment references it. Exercise deletion cascades progress.
- Training exercises can reference shared definitions with `RESTRICT` so active catalog content is not deleted out from under plans.

## Indexes

- `User.email` unique: login lookup and duplicate prevention.
- `RefreshToken.tokenHash` unique, `(userId, revokedAt)`, `(familyId, revokedAt)`, and `expiresAt`: token lookup, logout/reuse revocation, and expiry maintenance.
- `(userId, practiceDate DESC, id)` and `(userId, status, practiceDate DESC)` on `PracticeSession`: user history/date ordering and status filters.
- `(category, isSystem, difficulty)` and `(ownerId, category)` on `DrillDefinition`: library browse filters and ownership scope.
- `(sessionId, category)` and `drillDefinitionId` on `Drill`: session drill retrieval/category filters and definition history.
- Unique `(drillId, deliveryNumber)` on `BowlingDelivery`: duplicate prevention and ordered delivery access (the unique index itself serves reads).
- `(isPublished, level)` on `TrainingPlan`; unique `(planId, dayNumber)` and `(dayId, order)` for ordered plan content.
- `(userId, status, startedAt DESC)` and `(planId, userId)` on `PlanEnrollment`: current enrollment and plan enrollment queries.
- Unique `(enrollmentId, exerciseId)` on `ExerciseProgress`: one progress row per exercise per run.

## Constraints

PostgreSQL enforces primary keys, UUID typing, enum membership, unique constraints, foreign keys, training profile bounds, nonnegative duration/count values, upper bounds for per-row metric counts, positive delivery/order/day numbers, positive plan durations, and protection against deleting used system definitions. The migration SQL includes CHECK constraints because Prisma schema syntax does not express PostgreSQL CHECKs.

The backend validates metric outcome equality for completed drills, positive totals on completion, category/mode consistency, ownership of custom definitions, single active enrollment behavior, and that progress exercises belong to the user's active enrollment. These rules involve request context or multiple rows and cannot be guaranteed by ordinary row-local CHECK constraints. Ball-by-ball aggregate totals are derived in the same transaction as delivery writes.

## Migrations

`prisma/migrations/20261106000000_initial/migration.sql` is the initial schema source. Apply it with `npm run prisma:deploy`; Prisma tracks applied migrations in `_prisma_migrations`. The migration was generated from the Prisma 7 datamodel and amended with the reviewed CHECK constraints and system-definition deletion trigger. It has not been applied in this environment because PostgreSQL was not installed or available.
