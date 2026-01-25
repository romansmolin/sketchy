# Setup and Commands

**Purpose**: Explain how to run the application locally, build for production, run lint/format checks, manage Prisma migrations, and run tests.
**Audience**: Developers and LLMs working on this repository.
**Last Updated**: 2026-01-24
**Related Docs**:

-   [Project Tech Stack](./project-tech-stack.md)
-   [Project Architecture](./project-architecture.md)
-   [API Guidelines](./api-guidelines.md)
-   [Prisma ORM and PostgreSQL](./prisma-postgres.md)
-   [Testing Strategy](./testing-strategy.md)

---

## Table of Contents

-   [Prerequisites](#prerequisites)
-   [Environment Setup](#environment-setup)
-   [Install Dependencies](#install-dependencies)
-   [Run the Application](#run-the-application)
-   [Build and Run Production](#build-and-run-production)
-   [Lint and Format](#lint-and-format)
-   [Prisma and Database Commands](#prisma-and-database-commands)
    -   [Generate Prisma Client](#generate-prisma-client)
    -   [Create a Migration](#create-a-migration)
    -   [Apply Migrations](#apply-migrations)
    -   [Reset Database](#reset-database)
-   [Run Tests](#run-tests)
    -   [E2E Tests](#e2e-tests)
    -   [Unit Tests](#unit-tests)
-   [Common Issues](#common-issues)

---

## Prerequisites

### System

-   Node.js 18+ installed
-   npm 9+ installed
-   PostgreSQL available locally or via Docker

### Repository requirements

-   You must have a valid `.env` file in the project root.

---

## Environment Setup

### 1) Create `.env`

Create `.env` in the repository root.

Required variables (minimum):

-   `DATABASE_URL`

Optional variables (feature-dependent):

-   Better Auth related secrets
-   AWS S3 credentials
-   OpenAI API key
-   Sentry DSN

[TODO: List the exact required env vars for auth/S3/OpenAI/Sentry once finalized in `shared/config/env.ts`.]

### 2) Verify env validation

If this repo validates env on boot, the app should fail fast when env is missing.

Expected behavior:

-   app prints a clear error and exits

---

## Install Dependencies

Run:

```bash
npm ci
```

Expected output:

```text
added <N> packages
```

If you prefer non-lockfile install (not recommended):

```bash
npm i
```

---

## Run the Application

### Development server

Run:

```bash
npm run dev
```

Expected output (example):

```text
ready - started server on 0.0.0.0:3000
```

Open:

-   `http://localhost:3000`

### Optional: specify port

If your scripts support `PORT`:

```bash
PORT=3001 npm run dev
```

---

## Build and Run Production

### 1) Build

Run:

```bash
npm run build
```

Expected output (example):

```text
✓ Compiled successfully
```

### 2) Start

Run:

```bash
npm run start
```

Expected output (example):

```text
ready - started server on 0.0.0.0:3000
```

Rules:

-   Production runs require a configured database and valid env.

---

## Lint and Format

### ESLint

Run:

```bash
npm run lint
```

Expected output (example):

```text
✓ No ESLint warnings or errors
```

If lint fails:

-   fix the reported file and re-run

### Prettier (check)

Run:

```bash
npm run format:check
```

Expected output (example):

```text
All matched files use Prettier code style!
```

### Prettier (write)

Run:

```bash
npm run format
```

Expected output (example):

```text
<files> formatted
```

[TODO: Confirm script names in `package.json`. If they differ, update this doc to match the repo scripts.]

---

## Prisma and Database Commands

This repo uses Prisma ORM with PostgreSQL.

Rule:

-   Prisma queries are executed only in repository layer.

See [Prisma ORM and PostgreSQL](./prisma-postgres.md).

### Generate Prisma Client

Run:

```bash
npx prisma generate
```

Expected output (example):

```text
✔ Generated Prisma Client
```

When to run:

-   after installing deps
-   after changing `schema.prisma`
-   after pulling new migrations

---

### Create a Migration

Use this when you change `prisma/schema.prisma`.

Run:

```bash
npx prisma migrate dev --name <migration_name>
```

Expected output (example):

```text
Applying migration
...
The following migration(s) have been applied
```

Rules:

-   Use kebab-case or snake_case for `<migration_name>`.
-   Keep migrations small and focused.

---

### Apply Migrations

#### Local development

Preferred local command:

```bash
npx prisma migrate dev
```

Expected output (example):

```text
Database is already in sync
```

#### Production / CI

Use deploy in non-interactive environments:

```bash
npx prisma migrate deploy
```

Expected output (example):

```text
Applying migration `...`
```

---

### Reset Database

This wipes the database and re-applies migrations.

Run:

```bash
npx prisma migrate reset --force
```

Expected output (example):

```text
Database reset successful
```

Warning:

-   Do not run this against shared or production databases.

---

## Run Tests

This repo is E2E-first.

See [Testing Strategy](./testing-strategy.md).

### E2E Tests

Install browsers (first time only):

```bash
npm run e2e:install
```

Expected output:

```text
Downloading browsers...
...
Done
```

Run E2E tests:

```bash
npm run e2e
```

Expected output (example):

```text
1 passed
```

Run Playwright UI:

```bash
npm run e2e:ui
```

Open report:

```bash
npm run e2e:report
```

[TODO: Confirm E2E scripts exist and match these names.]

---

### Unit Tests

Policy:

-   Unit tests are created and run only when explicitly requested.

If unit tests are introduced later:

-   document the chosen runner in a dedicated file

---

## Common Issues

### Prisma cannot connect

Symptoms:

-   `P1001` errors
-   connection refused

Checklist:

-   `PRISMA_DATABASE_URL` is set
-   Postgres is running
-   hostname/port/user/password are correct

### Build fails due to server-only imports

Symptoms:

-   Next.js bundling errors

Checklist:

-   Ensure server-only modules include `import 'server-only'`
-   Ensure client components do not import `shared/lib/di/**`, Prisma, AWS, OpenAI

### E2E tests flaky

Checklist:

-   use `data-testid`
-   avoid `waitForTimeout`
-   assert UI loading states

See [Testing Strategy](./testing-strategy.md#flakiness-rules).
