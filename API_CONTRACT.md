# CricketIQ API contract

Base path: `/api/v1`. All JSON success responses use `{ "success": true, "data": ... }`. All errors use `{ "success": false, "error": { "code": "...", "message": "...", "details": [] } }`. Validation details are an array of `{ "path": "drills.0.totalBalls", "message": "..." }`.

The API is authenticated with `Authorization: Bearer <accessToken>` except for registration, login, refresh, password-recovery request, and `/healthz`. IDs are UUID strings. Timestamps are ISO 8601 UTC; practice dates are `YYYY-MM-DD`.

## Authentication and player profile

| Method | Path                    | Purpose                                                                    |
| ------ | ----------------------- | -------------------------------------------------------------------------- |
| POST   | `/auth/register`        | Create an account and return user plus tokens                              |
| POST   | `/auth/login`           | Verify password and return user plus tokens                                |
| POST   | `/auth/refresh`         | Rotate a one-use refresh token and issue an access token                   |
| POST   | `/auth/logout`          | Revoke the presented refresh token for the current user                    |
| POST   | `/auth/logout-all`      | Revoke all refresh-token families for the current user                     |
| GET    | `/auth/me`              | Return the current player                                                  |
| POST   | `/auth/forgot-password` | Explicitly returns `503 NOT_CONFIGURED`; it does not claim to email anyone |
| GET    | `/profile/me`           | Retrieve the current player profile                                        |
| PUT    | `/profile/me`           | Update one or more profile fields                                          |

Registration request: `{ "displayName": "Aarav Mehta", "email": "player@example.com", "password": "..." }`. Login uses `{ "email": "...", "password": "..." }`. Registration/login response data is `{ "user": { "id", "email", "displayName", "primaryRole", "battingStyle", "bowlingStyle", "skillLevel", "trainingDays", "trainingMinutes" }, "tokens": { "accessToken", "refreshToken", "tokenType", "expiresIn" } }`. Null profile fields are valid until onboarding is complete.

Refresh request: `{ "refreshToken": "..." }`. Response data contains `{ "accessToken", "refreshToken", "tokenType", "expiresIn" }`. Every successful refresh invalidates the previous token. Reuse of a rotated token revokes its token family.

Profile enum values match the mobile handoff: roles `Batsman`, `Bowler`, `All-rounder`, `Wicketkeeper`; batting `Right-handed`, `Left-handed`; bowling `Right-arm fast`, `Left-arm fast`, `Right-arm medium`, `Left-arm medium`, `Off-spin`, `Leg-spin`, `Other`; skill `Beginner`, `Intermediate`, `Advanced`. Training days are 1–7 and daily minutes 15–360.

## Sessions and drills

| Method | Path                             | Purpose                                                     |
| ------ | -------------------------------- | ----------------------------------------------------------- |
| POST   | `/sessions`                      | Create a draft or completed session                         |
| GET    | `/sessions`                      | List own sessions with pagination, filtering and sorting    |
| GET    | `/sessions/{sessionId}`          | Get an owned session and its drills                         |
| PUT    | `/sessions/{sessionId}`          | Replace an owned session and its drill list transactionally |
| POST   | `/sessions/{sessionId}/complete` | Validate and complete an owned draft transactionally        |
| DELETE | `/sessions/{sessionId}`          | Delete an owned session                                     |

Create/update session body:

```json
{
  "date": "2026-11-06",
  "durationMinutes": 45,
  "notes": "Release-point work",
  "status": "DRAFT",
  "drills": []
}
```

`durationMinutes` can be omitted/zero while a draft is incomplete; completed sessions require a positive duration and at least one valid drill. List query supports `page`, `pageSize` (maximum 100), `from`, `to`, `category`, `drillDefinitionId`, `sort` (`practiceDate` or `createdAt`) and `order` (`asc` or `desc`). List data is `{ "items": [], "page": 1, "pageSize": 20, "total": 0, "totalPages": 0 }`.

Every drill uses a canonical uppercase `category`: `BOWLING`, `BATTING`, or `FIELDING`. `drillDefinitionId` is optional; when present the definition must be a system drill or owned by the current user and its category must match.

### Bowling

Summary request:

```json
{
  "category": "BOWLING",
  "mode": "SUMMARY",
  "name": "Good length line",
  "totalBalls": 12,
  "onTargetBalls": 8,
  "goodBalls": 6,
  "looseBalls": 4,
  "badBalls": 2
}
```

Counts are non-negative integers. `onTargetBalls` cannot exceed `totalBalls`; a completed drill needs positive `totalBalls` and `goodBalls + looseBalls + badBalls === totalBalls`.

Ball-by-ball request:

```json
{
  "category": "BOWLING",
  "mode": "BALL_BY_BALL",
  "deliveries": [
    { "deliveryNumber": 1, "targetResult": "ON_TARGET", "quality": "GOOD" },
    {
      "deliveryNumber": 2,
      "targetResult": "OFF_TARGET",
      "quality": "LOOSE",
      "notes": "Short of length"
    }
  ]
}
```

Delivery numbers are positive and unique within each drill. Target results are `ON_TARGET` / `OFF_TARGET`; quality is `GOOD` / `LOOSE` / `BAD`. The request schema rejects aggregate summary fields in this mode. The backend derives and transactionally stores all bowling totals from the deliveries.

### Batting

Fields are top-level: `ballsFaced`, `goodShots`, `looseShots`, `badShots`, `noShotBalls`, `dismissals`. All are non-negative integers. A completed drill requires positive balls faced and the four outcome counts must sum to `ballsFaced`; dismissals cannot exceed balls faced. The rate denominator is `goodShots + looseShots + badShots`, excluding no-shot balls. `goodShotPercent` is `null` when the denominator is zero.

### Fielding

Fields are `fieldingType` (`CATCHING`, `GROUND_FIELDING`, `THROWING`), `attempts`, `successes`, `failures`. Counts are non-negative integers. A completed drill requires positive attempts and `successes + failures === attempts`. `successPercent` is `null` when attempts is zero.

Drafts may contain missing counts or no detailed deliveries; all values that are supplied must still be valid non-negative integers. Completion always revalidates inside the transaction.

## Analytics

| Method | Path                  |
| ------ | --------------------- |
| GET    | `/analytics/overview` |
| GET    | `/analytics/bowling`  |
| GET    | `/analytics/batting`  |
| GET    | `/analytics/fielding` |

Optional query parameters are `from`, `to`, `drillDefinitionId` and `groupBy` (`day`, `week`, `month`). Without dates, analytics defaults to the last 30 days. The immediately preceding interval of equal length is used for comparisons. Only completed sessions are included. Session counts and practice minutes count each session once even when it has multiple matching drills.

Overview data includes `totals: { sessions, totalDrills, practiceMinutes }`, `previousPeriod`, and `bowling`, `batting`, `fielding` metric objects (each with its trend series). Category responses include volume fields, `previousPeriod`, weighted percentages, comparison percentage and trend series. Trend objects contain `period`, `sessions`, `totalDrills`, `practiceMinutes` and weighted category totals/rates. Percentages are calculated from summed raw counts (never averages of drill percentages), rounded to one decimal place, and are `null` for zero denominators. Empty periods return `hasData: false`, zero counts, null rates and an empty trend.

## Drill library

| Method | Path                | Purpose                                                    |
| ------ | ------------------- | ---------------------------------------------------------- |
| GET    | `/drills`           | List system definitions and the current user's definitions |
| GET    | `/drills/{drillId}` | Retrieve one available definition                          |
| POST   | `/drills`           | Create a player-owned custom definition                    |
| DELETE | `/drills/{drillId}` | Delete only a player-owned custom definition               |

List filters: `page`, `pageSize`, `category`, `difficulty`, `search`. System entries have `isSystem: true` and no owner; custom entries are scoped to the authenticated player.

## Training plans

| Method | Path                                    | Purpose                                                                |
| ------ | --------------------------------------- | ---------------------------------------------------------------------- |
| GET    | `/training-plans`                       | List published plans with pagination and optional `level`              |
| GET    | `/training-plans/{planId}`              | Get a plan, ordered days and exercises                                 |
| POST   | `/training-plans/{planId}/start`        | Abandon the current active enrollment and create a new enrollment      |
| GET    | `/training-plans/current`               | Return the current active enrollment and its progress, or `data: null` |
| PATCH  | `/plan-exercises/{exerciseId}/progress` | Set completion in a specific enrollment                                |

Progress request: `{ "enrollmentId": "<uuid>", "completed": true }`. The enrollment ID is required even when a player restarts the same plan. The exercise must belong to that enrollment. Responses include the enrollment ID, plan, stable exercise IDs, completed exercise IDs, and progress totals/percentage. Marking every exercise complete marks that enrollment completed.

## Error status mapping

Zod input-shape errors return 400; semantically inconsistent drill completion returns 422; malformed JSON 400; unauthenticated 401; forbidden CORS conditions 403; missing or non-owned resources 404; unique/concurrent conflicts 409; oversized request bodies 413; rate limit 429; unconfigured password recovery 503; unexpected errors 500 with no production stack trace.
