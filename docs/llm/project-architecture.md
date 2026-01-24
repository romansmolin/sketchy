# Project Architecture

**Purpose**: Define the architectural rules of this boilerplate (FSD + Clean Architecture on server) so contributors and LLMs can add features without breaking boundaries.
**Audience**: Developers and LLMs working with this codebase.
**Last Updated**: 2026-01-24
**Related Docs**:

-   [Project Tech Stack](./project-tech-stack.md)
-   [TODO: Folder Structure](./folder-structure.md)
-   [TODO: Setup and Commands](./setup-and-commands.md)

---

## Table of Contents

-   [Architecture Goals](#architecture-goals)
-   [High-Level Model](#high-level-model)
-   [Layers and Responsibilities](#layers-and-responsibilities)
-   [Dependency Rules](#dependency-rules)
-   [Server-Side Flow](#server-side-flow)
-   [Client-Side Flow](#client-side-flow)
-   [Contracts and Validation](#contracts-and-validation)
-   [Dependency Injection](#dependency-injection)
-   [Repository and Persistence Rules](#repository-and-persistence-rules)
-   [External Integrations](#external-integrations)
-   [Where Code Must Live](#where-code-must-live)
-   [Module Public APIs](#module-public-apis)
-   [Common Decisions and Rationale](#common-decisions-and-rationale)
-   [Patterns to Follow](#patterns-to-follow)
-   [Anti-Patterns to Avoid](#anti-patterns-to-avoid)
-   [Change Checklist](#change-checklist)

---

## Architecture Goals

-   Fast MVP development without structural debt.
-   Predictable placement of code (LLM-friendly).
-   Strict boundaries that prevent accidental coupling.
-   Tech independence at the business-logic level via interfaces and DI.
-   Full-stack support inside Next.js (App Router) without turning `src/app/` into a monolith.

---

## High-Level Model

This boilerplate combines:

-   **Feature-Sliced Design (FSD)** for UI composition and modularity.
-   **Clean Architecture-style server flow** for API and server operations.

The key boundary is:

-   `src/app/` is a **framework boundary** (routing, adapters).
-   Domain and business logic live outside `src/app/`.

System model (conceptual):

```text
UI (widgets/features/entities ui)
  -> Client API (RTK Query endpoints)
     -> Service layer (Axios services)
        -> Next.js Route Handler (app/api/**/route.ts)
           -> Controller (DTO parsing + error mapping)
              -> Use-case (business rules)
                 -> Interfaces (abstractions)
                    -> Repository (Prisma) / Adapters (S3/OpenAI/etc)
```

---

## Layers and Responsibilities

This repo uses these layers under `src/`:

### `shared/`

Cross-cutting building blocks.

-   Infrastructure clients (Prisma singleton, S3 client, OpenAI client).
-   DI container and tokens.
-   UI primitives and wrappers (shadcn/ui wrappers).
-   Shared validation schemas.

Rules:

-   `shared/` must not import from any higher layer.

### `entities/`

Domain modules (full-stack safe).

-   Domain model types and utilities.
-   Entity UI (cards, small views).
-   Server-side modules for entity-owned business logic:
    -   controllers
    -   use-cases
    -   interfaces
    -   repositories
    -   adapters
-   Client-side API endpoints and services for the entity.

Rules:

-   Entities may import from `shared/` only.
-   Entities must not import from `features/` or `widgets/`.

### `features/`

User actions and workflows.

-   Orchestrates multiple entities.
-   Holds feature UI and client-side state.
-   Defines feature-level DTOs (if needed).

Rules:

-   Features may import from `entities/` and `shared/`.
-   Features must not import from `widgets/`.

### `widgets/`

Page-level compositions.

-   Composes features and entities into reusable blocks.
-   Also holds “sections” with variants for marketing/app blocks.

Rules:

-   Widgets may import from `features/`, `entities/`, `shared/`.
-   Widgets should not contain business rules.

### `pages/` (optional)

If used, `pages/` acts as FSD “pages” modules (not Next.js Pages Router).

-   Modular page assembly.

Rules:

-   This is not the legacy Next.js Pages Router.

### `app/`

Next.js App Router boundary.

-   Layouts and route groups.
-   Route handlers.
-   Server actions (optional).
-   Providers.

Rules:

-   Keep it thin.
-   No business rules.
-   No persistence.

---

## Dependency Rules

### Allowed imports (downward-only)

-   `shared/` → `shared/`
-   `entities/` → `shared/`
-   `features/` → `entities/`, `shared/`
-   `widgets/` → `features/`, `entities/`, `shared/`
-   `pages/` → `widgets/`, `features/`, `entities/`, `shared/`
-   `app/` → any layer (but must remain thin)

### Disallowed imports

-   `shared/` importing from anything above it.
-   `entities/` importing from `features/` or `widgets/`.
-   `features/` importing from `widgets/`.

---

## Server-Side Flow

Server-side operations must follow a clean flow:

1. **Route handler**: `src/app/api/**/route.ts`

    - HTTP boundary.
    - Reads request.
    - Delegates.
    - Returns response.

2. **Controller**: `src/entities/<entity>/api/server/controller/`

    - Parses input DTO (Zod).
    - Maps errors to HTTP response shapes.
    - Calls use-case.

3. **Use-case**: `src/entities/<entity>/api/server/use-cases/`

    - Business logic.
    - Uses interfaces.
    - No Next.js imports.
    - No Prisma imports.

4. **Interfaces**: `src/entities/<entity>/api/server/interfaces/`

    - Abstractions for repositories and external integrations.

5. **Repository**: `src/entities/<entity>/api/server/repositories/`

    - Persistence implementation (Prisma).

6. **Adapters**: `src/entities/<entity>/api/server/adapters/`
    - External services (S3, OpenAI, payment providers, etc.).

Server-only enforcement:

-   Server-only modules should use `server-only` guards when applicable.

---

## Client-Side Flow

Client-side data access is standardized to:

1. **RTK Query endpoints** in `src/entities/<entity>/api/client/`
2. Endpoints must prefer **`queryFn`**.
3. **Axios service functions** implement actual HTTP calls:
    - `src/entities/<entity>/api/client/services/`
    - `src/features/<feature>/api/client/services/` (only for cross-entity flows)

Rules:

-   UI must not call Axios directly.
-   Service functions return data (not AxiosResponse).
-   RTK Query must normalize errors consistently.
-   RTK Query must pass cancellation signals to services.

---

## Contracts and Validation

Validation is required at all boundaries.

### Zod DTO placement

-   Entity server DTOs: `src/entities/<entity>/api/server/contracts/`
-   Feature DTOs: `src/features/<feature>/contracts/`
-   Shared schemas: `src/shared/lib/validation/`

Rules:

-   Parse inputs at the boundary (controller / route handler / server action).
-   Do not trust `req.json()` or `FormData`.
-   Use DTO schemas as the canonical definition of request/response shapes.

---

## Dependency Injection

DI is used to keep business logic independent from infrastructure.

### Composition root

-   Bindings live in: `src/shared/lib/di/container.server.ts`
-   Tokens live in: `src/shared/lib/di/tokens.ts`

Rules:

-   Resolve dependencies only at edges:
    -   route handlers
    -   server actions
-   Do not resolve from inside use-cases, repositories, UI, or shared helpers.

Default lifetime:

-   Prefer singleton bindings unless a scope is required.

---

## Repository and Persistence Rules

-   Prisma client lives in `src/shared/lib/database/` and is server-only.
-   Repositories are the only place where Prisma is used.
-   Use-cases depend on interfaces, not Prisma.

Migration rules:

-   Do not edit applied migrations.
-   Create new migrations for fixes.

---

## External Integrations

External systems belong to `shared/` (infrastructure clients) and entity adapters.

Expected locations:

-   OpenAI: `src/shared/lib/ai/openai/` (server-only)
-   S3: `src/shared/lib/storage/` (server-only)
-   Monitoring: `src/shared/lib/monitoring/`

Rules:

-   Keys and secrets must never be exposed to client code.
-   Adapters must be injected via interfaces.

---

## Where Code Must Live

Use this as a placement decision table.

| Concern                            | Correct Location                                                | Notes                                          |
| ---------------------------------- | --------------------------------------------------------------- | ---------------------------------------------- |
| Next.js pages/layouts/route groups | `src/app/`                                                      | Framework boundary. Keep thin.                 |
| HTTP endpoints                     | `src/app/api/**/route.ts`                                       | Adapter only.                                  |
| Server actions                     | `src/app/actions/`                                              | Adapter only.                                  |
| Business rules                     | `entities/*/api/server/use-cases/` or `features/*/application/` | Prefer entity ownership; features orchestrate. |
| DTO schemas                        | `contracts/` folders                                            | Zod at boundaries.                             |
| DB access                          | `entities/*/api/server/repositories/`                           | Prisma only here.                              |
| External integrations              | `entities/*/api/server/adapters/` + `shared/lib/*`              | Inject via interfaces.                         |
| Client caching & hooks             | `entities/*/api/client/`                                        | RTK Query endpoints live here.                 |
| Client HTTP calls                  | `*/api/client/services/`                                        | Axios services only, no UI direct calls.       |
| UI primitives                      | `shared/ui/`                                                    | shadcn/ui + wrappers.                          |
| Page sections with variants        | `widgets/sections/`                                             | High-level blocks only.                        |

---

## Module Public APIs

Every slice must expose a stable public surface.

Rules:

-   Each slice must have `index.ts`.
-   Cross-slice imports must use `index.ts`.
-   Do not deep-import internal files from another slice.

---

## Common Decisions and Rationale

### Entities contain server modules

This repo is full-stack. We place server-side clean architecture modules (controller/use-case/repository) inside `entities/` to:

-   keep ownership close to the domain
-   avoid creating a separate backend-only layer
-   keep MVP delivery fast while preserving boundaries

### `processes/` is not used

The FSD `processes` layer is intentionally not used here.

-   Workflows are represented as `features/` and `widgets/` compositions.

### Inversify is kept minimal

DI exists to prevent tech coupling, but must not become “framework inside framework”.

-   Container is only a wiring point.
-   Application code must remain simple.

---

## Patterns to Follow

-   Thin adapters (route handlers / server actions).
-   Boundary validation (Zod at controllers and actions).
-   Use-case purity (business logic without framework imports).
-   Interface-driven dependencies.
-   Single composition root (Inversify).
-   Axios services called from RTK Query `queryFn`.

---

## Anti-Patterns to Avoid

-   Prisma in UI, controllers, or route handlers.
-   Business rules in `src/app/`.
-   Deep imports across slices.
-   Resolving the DI container from core logic.
-   Axios calls directly from UI.
-   Mixing server-only modules into client bundles.

---

## Change Checklist

When adding a new server capability:

-   DTO exists in `contracts/`.
-   Controller validates DTO and maps errors.
-   Use-case contains business rules.
-   Interfaces define dependencies.
-   Repository/adapters implement dependencies.
-   DI container binds implementations.
-   `index.ts` exports updated.

When adding a new client capability:

-   Service exists in `*/api/client/services/`.
-   RTK Query endpoint uses `queryFn` and calls service.
-   Errors are normalized.
-   Cancellation is supported.
-   UI uses hooks, not Axios.

---
