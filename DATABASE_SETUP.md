# CricketIQ PostgreSQL setup

This repository pins Prisma ORM 7.10.1 and uses Prisma's PostgreSQL `pg` adapter. Prisma 7 reads the connection string from `prisma.config.js`; keep secrets in the ignored `.env` file and never put them in migration files or logs.

## 1. Install and start PostgreSQL

The implementation environment checked for `psql`, `postgres`, and a Windows PostgreSQL service. None was present. Install PostgreSQL 15 or newer before running migrations. On Windows, use the official installer at <https://www.postgresql.org/download/windows/> and include the command line tools. Choose a password for the PostgreSQL administrator during installation and keep it private. This installation is a system-level change; it has not been performed by this setup task.

After installation, start the service from **Services** (`services.msc`) or from an elevated PowerShell window, using the installed service name, commonly:

```powershell
Get-Service *postgres*
Start-Service postgresql-x64-17
```

Replace the service name with the one shown by `Get-Service`. Check installation with `psql --version`.

## 2. Create the application role and database

Connect using the `postgres` administrator account in `psql` or pgAdmin. The application account must not be a superuser. Use an interactive password prompt so the password is not written in shell history or logs:

```sql
CREATE ROLE cricketiq_app LOGIN PASSWORD 'choose-a-long-unique-secret';
CREATE DATABASE cricketiq_db OWNER cricketiq_app;
```

For an existing database, grant only the access the application needs:

```sql
GRANT CONNECT, TEMPORARY ON DATABASE cricketiq_db TO cricketiq_app;
\connect cricketiq_db
GRANT USAGE, CREATE ON SCHEMA public TO cricketiq_app;
```

Use a separate role and database for automated integration tests (for example `cricketiq_test` / `cricketiq_test_db`). Do not point tests at development or production data.

## 3. Configure environment variables

From this folder:

```powershell
Copy-Item .env.example .env
```

Edit `.env` locally. Set `DATABASE_URL` to `postgresql://cricketiq_app:<URL-encoded-password>@localhost:5432/cricketiq_db?schema=public`. URL-encode special characters in the password. Generate `ACCESS_TOKEN_SECRET` with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

`.env` is ignored by Git. Do not paste secrets into chat, command output, or committed files.

Test PostgreSQL authentication with `psql` without putting the password in the command line:

```powershell
psql -h localhost -U cricketiq_app -d cricketiq_db -W -c 'SELECT current_database(), current_user, version();'
```

Alternatively, enter the connection details in pgAdmin. Prisma's connectivity check is run by the migration and application startup commands below.

## 4. Generate client, migrate, and seed

Install locked dependencies, validate the Prisma schema, and generate the client:

```powershell
npm ci
npm run prisma:validate
npm run prisma:generate
```

Apply committed migrations with `npm run prisma:deploy`. For local schema development only, create a named migration with `npm run prisma:migrate -- --name descriptive_change`. Prisma Migrate records each applied migration in `_prisma_migrations`; migrations are the source of truth. Do not use `prisma db push` in place of migrations. Never reset a database containing data without explicit approval and a verified backup.

Load the system drill library and plans with `npm run db:seed`. The seed uses stable keys/codes and upserts, so repeated runs do not make duplicate system drills or plans.

## 5. Inspect the database

```powershell
npm run prisma:status
npx prisma studio
```

In `psql`, use `\dt` to list tables, `\d "PracticeSession"` to inspect columns and constraints, and `SELECT migration_name, finished_at FROM "_prisma_migrations" ORDER BY started_at;` to inspect migration history. The schema and its ownership/index decisions are documented in [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md).

## 6. Start the API

```powershell
npm run dev
```

The server connects to PostgreSQL before listening. `GET http://localhost:3000/healthz` checks process health; a successful startup is what confirms the configured DB connection. API endpoints are under `/api/v1`.

## 7. Troubleshooting

- **`psql` not found:** add PostgreSQL's `bin` folder to `PATH`, then open a new terminal.
- **Connection refused:** check the PostgreSQL service, port 5432, and `listen_addresses`.
- **Password authentication failed:** verify the role/password and `pg_hba.conf`; do not weaken authentication globally.
- **Permission denied for schema:** grant `USAGE, CREATE` on `public` to the migration role. Runtime-only deployments can use a narrower role after migrations.
- **Prisma says `DATABASE_URL` is missing:** confirm `.env` is in the backend root and is named `.env` (not `.env.txt`). Prisma 7 loads it through `prisma.config.js`.
- **Migration drift:** inspect `npm run prisma:status` and migration SQL. Do not reset the database to hide drift.

## 8. Backup and restore basics

Use PostgreSQL's `pg_dump -Fc -f cricketiq_db.dump -h localhost -U cricketiq_app cricketiq_db` for a custom-format backup. Restore into an empty target database with `pg_restore --clean --if-exists -d cricketiq_db_restore cricketiq_db.dump`. Store backups securely, restrict access, test restores, and use a protected secret prompt or `.pgpass`; never put a password in the command itself.

## Mobile app connection

The mobile app calls the API, not PostgreSQL. Set its `CRICKETIQ_API_MODE=api` and `CRICKETIQ_API_BASE_URL`; use `http://10.0.2.2:3000` from an Android emulator, `http://127.0.0.1:3000` with `adb reverse tcp:3000 tcp:3000` for a USB-connected device, or the computer's reachable LAN address. Use HTTPS outside local development. The API base path is `/api/v1`.
