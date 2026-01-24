# Client vs Server Separation

**Purpose**: Define strict rules for separating client-side and server-side code in this Next.js App Router boilerplate to prevent bundling leaks, security issues, and architectural drift.
**Audience**: Developers and LLMs working with this codebase.
**Last Updated**: 2026-01-24
**Related Docs**:

-   [Project Architecture](./project-architecture.md)
-   [Folder Structure](./folder-structure.md)
-   [Project Tech Stack](./project-tech-stack.md)
-   [Naming Conventions](./naming-conventions.md)

---

## Table of Contents

-   [Core Principle](#core-principle)
-   [What Counts as Server Code](#what-counts-as-server-code)
-   [What Counts as Client Code](#what-counts-as-client-code)
-   [Canonical Locations](#canonical-locations)
-   [Import Rules](#import-rules)
-   [Next.js Boundaries](#nextjs-boundaries)
-   [Security Rules](#security-rules)
-   [Data Fetching Rules](#data-fetching-rules)
-   [DI Container Rules](#di-container-rules)
-   [Infrastructure Rules](#infrastructure-rules)
-   [Common Mistakes](#common-mistakes)
-   [Patterns to Follow](#patterns-to-follow)
-   [Anti-Patterns to Avoid](#anti-patterns-to-avoid)
-   [Checklist](#checklist)

---

## Core Principle

This repo is full-stack, but the boundary is strict:

-   **Server code can import server-only modules.**
-   **Client code must never import server-only modules.**

If a module touches secrets, filesystem, database, or privileged integrations, it is server-only.

---

## What Counts as Server Code

Server code is any code that:

-   Uses secrets or server-only environment variables.
-   Calls the database (Prisma/PostgreSQL).
-   Calls privileged third-party services (OpenAI, S3, payment gateways).
-   Uses Next.js server runtime APIs.

Typical server-only artifacts:

-   Prisma client singleton.
-   Repositories.
-   Use-cases.
-   Controllers.
-   DI container.
-   OpenAI/S3 clients.

---

## What Counts as Client Code

Client code is any code that:

-   Runs in the browser.
-   Renders interactive UI.
-   Uses client-side state.
-   Uses RTK Query hooks.
-   Uses GSAP.

Typical client artifacts:

-   React Client Components (`'use client'`).
-   RTK Query endpoints and hooks.
-   Axios services called by RTK Query `queryFn`.
-   UI components and section variants.

---

## Canonical Locations

Use these locations as the default placement rules.

### Server-only locations

-   `src/entities/*/api/server/**`
-   `src/shared/lib/database/**`
-   `src/shared/lib/di/**`
-   `src/shared/lib/ai/**`
-   `src/shared/lib/storage/**`

### Client-only locations

-   `src/entities/*/api/client/**`
-   `src/features/*/ui/**`
-   `src/widgets/**/ui/**`
-   `src/shared/ui/**`
-   `src/shared/api/client/**`

### Mixed (framework boundary)

-   `src/app/**`

Rules for `src/app/`:

-   It may contain both server and client components.
-   It must remain thin and delegate business logic.

---

## Import Rules

### Hard rule

-   Client modules must not import anything from server-only locations.

### FSD rule

See [Project Architecture](./project-architecture.md) for layer import directions.

### Practical rule

If a file imports any of the following, it must be server-only:

-   `@prisma/client`
-   `openai`
-   `@aws-sdk/*`
-   `inversify`

---

## Next.js Boundaries

### Server Components (default)

-   Can call server-only modules.
-   Must not use browser-only APIs.

### Client Components (`'use client'`)

-   Must not import server-only modules.
-   May use RTK Query hooks.
-   May use GSAP.

### Route Handlers (`src/app/api/**/route.ts`)

-   Must act as adapters.
-   Must not contain business rules or persistence.
-   Must resolve dependencies at the edge and delegate to controllers/use-cases.

### Server Actions (`src/app/actions/**`)

-   Optional.
-   Must act as adapters.
-   Must validate input and delegate to use-cases.

---

## Security Rules

-   Never expose secrets to the browser.
-   Never read server-only env vars in client code.
-   Do not send privileged tokens to the client.

Environment variable convention:

-   `NEXT_PUBLIC_*` is allowed in client bundles.
-   Anything else must be treated as server-only.

[TODO: Confirm which env vars are intended to be public in this repo.]

---

## Data Fetching Rules

### Client-side fetching

-   UI components must not call Axios directly.
-   RTK Query endpoints must use `queryFn` and call Axios **service functions**.
-   Service functions must return data and support cancellation.

### Server-side fetching

-   Server Components should call server-side use-cases/repositories directly when rendering.
-   Prefer server rendering for initial page load and SEO-sensitive pages.

### Internal API boundary

-   Client calls internal API via `/api/*`.
-   `/api/*` is a thin adapter to controllers/use-cases.

---

## DI Container Rules

DI resolution is allowed only at edges.

Allowed:

-   Route handlers.
-   Server actions.

Forbidden:

-   Use-cases.
-   Repositories.
-   UI components.
-   Shared utilities.

Rationale:

-   Keeps core logic testable.
-   Prevents hidden coupling.

---

## Infrastructure Rules

### Prisma

-   Server-only.
-   Used only inside repositories.

### OpenAI

-   Server-only.
-   Never call OpenAI from client code.

### S3

-   Server-only.
-   Prefer presigned URLs; upload from client directly to S3.

### Sentry

-   Client + server.
-   Do not log secrets.

---

## Common Mistakes

-   Importing Prisma (or a repository) into a Client Component.
-   Importing the DI container into non-edge modules.
-   Calling Axios from UI components.
-   Using a server-only env var in a client file.
-   Putting business rules inside `src/app/api/**/route.ts`.

---

## Patterns to Follow

-   Server-only modules have a single responsibility and live in server-only folders.
-   Client code uses RTK Query hooks and does not know about persistence.
-   Route handlers/server actions are strict boundaries and delegate.
-   External integrations are injected via interfaces.

---

## Anti-Patterns to Avoid

-   “Shared” files that import server-only libs and are used by client code.
-   Exporting server-only symbols from a slice `index.ts` used by client.
-   Data fetching duplicated across UI and endpoints.
-   Disabling Next.js warnings instead of fixing boundaries.

---

## Checklist

Before merging:

-   [ ] No client module imports `@prisma/client`, `openai`, `@aws-sdk/*`, or `inversify`.
-   [ ] No UI calls Axios directly.
-   [ ] All RTK Query endpoints use `queryFn` + service functions.
-   [ ] All server-only integrations stay behind server boundaries.
-   [ ] `src/app/api/**/route.ts` contains adapter code only.
-   [ ] No server-only env var is used in client code.
