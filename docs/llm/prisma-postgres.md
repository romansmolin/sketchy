# Prisma ORM and PostgreSQL

**Purpose**: Define how Prisma ORM is used in this boilerplate and enforce that Prisma queries are executed only in the repository layer.
**Audience**: Backend/full-stack developers and LLMs implementing server-side persistence.
**Last Updated**: 2026-01-24
**Related Docs**:

-   [Project Architecture](./project-architecture.md)
-   [Folder Structure](./folder-structure.md)
-   [Client vs Server Separation](./client-vs-server.md)
-   [API Guidelines](./api-guidelines.md)
-   [Dependency Injection with Inversify](./dependency-injection-inversify.md)

---

## Rules

### Prisma is the ORM

-   This project uses **Prisma ORM** with **PostgreSQL**.

### Prisma queries are repository-only

Prisma queries must be executed **only** inside the repository layer.

Allowed location:

-   `src/entities/<entity>/api/server/repositories/**`

Forbidden locations (non-exhaustive):

-   `src/app/api/**` (route handlers)
-   `src/app/actions/**` (server actions)
-   `src/entities/<entity>/api/server/use-cases/**` (business logic)
-   `src/entities/<entity>/api/server/controller/**` (boundary parsing)
-   `src/entities/<entity>/api/server/adapters/**` (external integrations)
-   Any client-side code (`'use client'`)

### Dependency direction

-   Use-cases depend on **interfaces**.
-   Repositories implement those interfaces using Prisma.
-   DI binds the interface token to the Prisma repository implementation.

---

## Enforcement Checklist

Before merging any change that touches persistence:

-   [ ] No file outside `*/api/server/repositories/**` imports `@prisma/client`.
-   [ ] Route handlers/controllers/use-cases do not contain Prisma queries.
-   [ ] Repository methods return explicitly shaped data (no leaking raw Prisma models unless intentional).
-   [ ] Repository is server-only and does not import any client modules.

---

[TODO: Add migration and schema management rules if this repo needs a dedicated Prisma workflow doc.]
