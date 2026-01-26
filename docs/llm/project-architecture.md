# Project Architecture

**Purpose**: Define the architectural rules of this boilerplate (FSD + Clean Architecture on server) so contributors and LLMs can add features without breaking boundaries.
**Audience**: Developers and LLMs working with this codebase.
**Last Updated**: 2026-01-26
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
-   [UI Component Usage Rules](#ui-component-usage-rules)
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
-   **Generic UI components** (`shared/components/`) - reusable wrappers around shadcn/ui.
-   UI primitives (`shared/ui/`) - shadcn/ui base components.
-   Shared validation schemas.

Rules:

-   `shared/` must not import from any higher layer.
-   **Generic components must be used primarily** when they exist (see [UI Component Usage Rules](#ui-component-usage-rules)).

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

### `views/` (required page modules)

If a route renders a UI page, it must be implemented as a view module under `views/`.

Rules:

-   Each page lives in `src/views/<page>-page/`.
-   `views/` composes `widgets/` and `features/` (and `entities/` when needed).
-   Page state and side effects must be isolated in hooks under `features/*/model/` or `widgets/*/model/`.
-   `views/` must not import from `src/app/` (one-way boundary).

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
-   Route pages must only render a view module from `src/views/<page>-page/`.
-   No local state, effects, or complex JSX in `src/app/**` pages.

---

## Dependency Rules

### Allowed imports (downward-only)

-   `shared/` → `shared/`
-   `entities/` → `shared/`
-   `features/` → `entities/`, `shared/`
-   `widgets/` → `features/`, `entities/`, `shared/`
-   `views/` → `widgets/`, `features/`, `entities/`, `shared/`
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
| UI page modules                    | `src/views/<page>-page/`                                        | Required for all routes that render UI pages.  |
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

Every slice must expose a stable public surface through `index.ts` files. This is a **critical FSD rule** that controls module boundaries and prevents tight coupling.

### Core Rule

**All cross-slice imports MUST use the public API (`index.ts`).**

-   Each slice (feature, entity, widget) must have an `index.ts` that defines its public interface.
-   Imports from other slices must only use these public APIs.
-   Direct imports of internal implementation files from another slice are forbidden.

### Structure

Public API files follow this pattern:

```
src/
├── features/
│   └── auth/
│       ├── index.ts                    ← Main feature public API
│       ├── auth-sign-up/
│       │   ├── index.ts                ← Sub-feature public API
│       │   ├── ui/
│       │   │   └── sign-up-form.tsx
│       │   └── contracts/
│       │       └── sign-up.dto.ts
│       ├── auth-sign-in/
│       │   ├── index.ts                ← Sub-feature public API
│       │   └── ...
│       └── ui/
│           └── google-sign-in-button.tsx
├── entities/
│   └── user/
│       ├── index.ts                    ← Entity public API
│       ├── ui/
│       │   └── user-menu.tsx
│       └── api/
│           ├── server/
│           │   └── ...
│           └── client/
│               └── ...
└── widgets/
    └── auth-tabs/
        ├── index.ts                    ← Widget public API
        └── ui/
            └── auth-tabs.tsx
```

### Public API Examples

#### Feature Public API

```typescript
// src/features/auth/index.ts
// Main feature public API - exports from all sub-features

// Auth Sign Up
export { SignUpForm, signUpSchema } from './auth-sign-up'
export type { SignUpDto } from './auth-sign-up'

// Auth Sign In
export { SignInForm, signInSchema } from './auth-sign-in'
export type { SignInDto } from './auth-sign-in'

// Auth Logout
export { LogoutButton } from './auth-logout'

// Google Sign In
export { GoogleSignInButton } from './ui/google-sign-in-button'
```

```typescript
// src/features/auth/auth-sign-up/index.ts
// Sub-feature public API

export { SignUpForm } from './ui/sign-up-form'
export { signUpSchema } from './contracts/sign-up.dto'
export type { SignUpDto } from './contracts/sign-up.dto'
```

#### Entity Public API

```typescript
// src/entities/user/index.ts

// User UI
export { UserMenu } from './ui/user-menu'

// User Types
export type { User } from './model/types'

// Server-side exports (use with caution - only in server contexts)
export { GetCurrentUserController } from './api/server/controller/get-current-user.controller'
export { GetCurrentUserUseCase } from './api/server/use-cases/get-current-user.usecase'
export { PrismaUserRepository } from './api/server/repositories/prisma-user.repository'
export type { IUserRepository } from './api/server/interfaces/user-repository.interface'
```

#### Widget Public API

```typescript
// src/widgets/auth-tabs/index.ts

export { AuthTabs } from './ui/auth-tabs'
```

### Usage Examples

**✅ CORRECT - Using Public API:**

```typescript
// In widgets/auth-tabs/ui/sign-up-tab.tsx
import { SignUpForm, GoogleSignInButton } from '@/features/auth'
import { Card } from '@/shared/ui/card'
```

```typescript
// In app/(app)/layout.tsx
import { UserMenu } from '@/entities/user'
import { LogoutButton } from '@/features/auth'
```

```typescript
// In shared/lib/di/container.server.ts
import {
  IUserRepository,
  GetCurrentUserController,
  GetCurrentUserUseCase,
  PrismaUserRepository
} from '@/entities/user'
```

**❌ WRONG - Deep importing internal files:**

```typescript
// DO NOT DO THIS!
import { SignUpForm } from '@/features/auth/auth-sign-up/ui/sign-up-form'
import { GoogleSignInButton } from '@/features/auth/ui/google-sign-in-button'
```

```typescript
// DO NOT DO THIS!
import { UserMenu } from '@/entities/user/ui/user-menu'
import { GetCurrentUserController } from '@/entities/user/api/server/controller/get-current-user.controller'
```

### Internal Imports

**Exception:** Within the same slice, you can use relative imports for internal files:

```typescript
// In features/auth/auth-sign-up/ui/sign-up-form.tsx
// ✅ OK - importing within the same slice
import { SignUpDto, signUpSchema } from '../contracts/sign-up.dto'
```

```typescript
// In features/auth/auth-sign-up/api/client/endpoints.ts
// ✅ OK - importing within the same slice
import { SignUpDto } from '../../contracts/sign-up.dto'
```

### Enforcement

To verify compliance, use the automated verification script:

```bash
npm run verify:api
```

This script:
- Scans all imports in `src/`
- Detects cross-slice deep imports
- Allows internal imports within the same slice
- Exits with error if violations are found

**Expected output when compliant:**

```
🔍 Checking for Public API violations...

Checking features...

Checking entities...

Checking widgets...

═══════════════════════════════════════════════
✅ No Public API violations found!
```

**Output when violations exist:**

```
🔍 Checking for Public API violations...

Checking features...

Checking entities...

Checking widgets...
❌ src/app/(auth)/auth/page.tsx
   import { AuthTabs } from '@/widgets/auth-tabs/ui/auth-tabs';

═══════════════════════════════════════════════
❌ Found 1 violation(s)

Fix by using public API imports:
  ✅ import { Component } from '@/features/feature-name'
  ❌ import { Component } from '@/features/feature-name/ui/component'
```

**Manual verification:**

You can also manually check for violations:

```bash
# Check for deep imports from features
grep -r "from '@/features/[^'\"]*/" src/ | grep -v "from '@/features/[^/]*'"

# Check for deep imports from entities
grep -r "from '@/entities/[^'\"]*/" src/ | grep -v "from '@/entities/[^/]*'"

# Check for deep imports from widgets
grep -r "from '@/widgets/[^'\"]*/" src/ | grep -v "from '@/widgets/[^/]*'"
```

**CI Integration:**

Add to your CI pipeline:

```yaml
- name: Verify Public API compliance
  run: npm run verify:api
```

### Benefits

-   **Encapsulation:** Internal implementation can change without breaking consumers.
-   **Clear contracts:** `index.ts` explicitly defines what's meant to be used externally.
-   **Easier refactoring:** Only need to update public API when renaming/moving internal files.
-   **LLM-friendly:** Clear import patterns make AI code generation more predictable.
-   **Dependency control:** Prevents accidental coupling to internal implementation details.

---

## UI Component Usage Rules

This boilerplate provides **generic components** in `src/shared/components/` that wrap shadcn/ui components with simplified, opinionated APIs.

### Core Rule

**Always use generic components when they exist.**

-   Generic components reduce boilerplate and enforce consistent patterns.
-   Only use shadcn/ui components directly (`@/shared/ui/*`) when no generic wrapper exists.
-   If you find yourself repeatedly using the same shadcn component pattern, create a new generic component.

### Available Generic Components

Located in `src/shared/components/`:

1. **GenericCard** - Card with standardized header, content, and optional footer
2. **GenericTabs** - Tabs with declarative API using `TabsListItem[]`

Import from public API:

```typescript
import { GenericCard, GenericTabs } from '@/shared/components'
import type { TabsListItem } from '@/shared/components'
```

### GenericCard Example

**✅ CORRECT - Using GenericCard:**

```typescript
// In widgets/auth-tabs/ui/sign-up-tab.tsx
import { SignUpForm, GoogleSignInButton } from '@/features/auth'
import { GenericCard } from '@/shared/components'

export const SignUpTab = () => {
    return (
        <GenericCard
            cardTitle="Create Account"
            cardDescripiton="Enter your details to create a new account"
            cardContent={
                <>
                    <SignUpForm />
                    <div className="relative">
                        <div className="absolute inset-0 flex items-center">
                            <span className="w-full border-t" />
                        </div>
                        <div className="relative flex justify-center text-xs uppercase">
                            <span className="bg-background px-2 text-muted-foreground">
                                Or continue with
                            </span>
                        </div>
                    </div>
                    <GoogleSignInButton />
                </>
            }
        />
    )
}
```

**❌ WRONG - Direct shadcn/ui usage when GenericCard exists:**

```typescript
// DO NOT DO THIS!
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/shared/ui/card'

export const SignUpTab = () => {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Create Account</CardTitle>
                <CardDescription>Enter your details to create a new account</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <SignUpForm />
                {/* ... */}
            </CardContent>
        </Card>
    )
}
```

### GenericTabs Example

**✅ CORRECT - Using GenericTabs:**

```typescript
// In widgets/auth-tabs/ui/auth-tabs.tsx
import { SignInTab } from './sign-in-tab'
import { SignUpTab } from './sing-up-tab'
import { GenericTabs, TabsListItem } from '@/shared/components'

const authTabsItems: TabsListItem[] = [
    {
        value: 'sign-in',
        lable: 'Sign In',
        component: <SignInTab />,
        dataTestId: 'sign-in-tab',
    },
    {
        value: 'sign-up',
        lable: 'Sign Up',
        component: <SignUpTab />,
        dataTestId: 'sign-up-tab',
    },
]

export function AuthTabs() {
    return <GenericTabs defaultValue={'sign-in'} tabsList={authTabsItems} />
}
```

**❌ WRONG - Direct shadcn/ui Tabs usage when GenericTabs exists:**

```typescript
// DO NOT DO THIS!
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'

export function AuthTabs() {
    return (
        <Tabs defaultValue="sign-in">
            <TabsList>
                <TabsTrigger value="sign-in">Sign In</TabsTrigger>
                <TabsTrigger value="sign-up">Sign Up</TabsTrigger>
            </TabsList>
            <TabsContent value="sign-in">
                <SignInTab />
            </TabsContent>
            <TabsContent value="sign-up">
                <SignUpTab />
            </TabsContent>
        </Tabs>
    )
}
```

### When to Use shadcn/ui Directly

Use shadcn/ui components directly (`@/shared/ui/*`) **only** when:

1. **No generic wrapper exists** for that component
2. **Custom behavior is required** that the generic component doesn't support
3. **Building a new generic component** in `shared/components/`

### Creating New Generic Components

If you find a repeated pattern, create a generic component:

1. **Place in:** `src/shared/components/<component-name>/`
2. **File:** `src/shared/components/<component-name>/<component-name>.tsx`
3. **Export in:** `src/shared/components/index.ts`
4. **Naming:** Use `Generic` prefix (e.g., `GenericCard`, `GenericTabs`)

**Generic component guidelines:**

-   Wrap shadcn/ui components with simplified props
-   Provide sensible defaults
-   Keep the API declarative and simple
-   Include TypeScript types
-   Export types in the public API

**Example structure:**

```typescript
// src/shared/components/generic-modal/generic-modal.tsx
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { ReactNode } from 'react'

interface GenericModalProps {
    title: string
    content: ReactNode
    isOpen: boolean
    onClose: () => void
}

export const GenericModal = ({ title, content, isOpen, onClose }: GenericModalProps) => {
    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                </DialogHeader>
                {content}
            </DialogContent>
        </Dialog>
    )
}
```

```typescript
// src/shared/components/index.ts
export { GenericTabs } from './generic-tabs/generic-tabs'
export { GenericCard } from './generic-card/generic-card'
export { GenericModal } from './generic-modal/generic-modal'
export type { TabsListItem } from './generic-tabs/generic-tabs'
```

### Benefits

-   **Less boilerplate:** Simpler API reduces code repetition
-   **Consistency:** All cards/tabs/modals have the same structure
-   **Easier refactoring:** Change wrapper implementation without touching consumers
-   **Better DX:** Autocomplete works better with simplified props
-   **Faster development:** Less time configuring common patterns

### Enforcement

When reviewing code:

1. Check if `@/shared/ui/*` imports exist in features/entities/widgets
2. If a generic component exists for that UI pattern, suggest using it
3. If the pattern repeats 2+ times, suggest creating a generic component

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
-   **Generic components first** - use `@/shared/components` before `@/shared/ui`.
-   **Public API imports** - use `index.ts` for cross-slice imports.

---

## Anti-Patterns to Avoid

-   Prisma in UI, controllers, or route handlers.
-   Business rules in `src/app/`.
-   **Deep imports across slices** (always use public APIs via `index.ts`).
-   **Using shadcn/ui directly when a generic component exists** (e.g., use `GenericCard` instead of `Card`).
-   Resolving the DI container from core logic.
-   Axios calls directly from UI.
-   Mixing server-only modules into client bundles.
-   Page routes in `src/app/**` containing state, effects, or large JSX trees.
-   “God components” that mix view layout and feature logic instead of hooks.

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

When adding or refactoring a page route:

-   `src/app/**/page.tsx` is a thin wrapper that renders a `views/` module.
-   Page state and side effects live in `features/*/model/` or `widgets/*/model/` hooks.
-   The view module composes features/widgets via public APIs (no deep imports).

When adding new UI components:

-   **Check for generic components first** in `@/shared/components`.
-   Use generic components when they exist (e.g., `GenericCard`, `GenericTabs`).
-   Only use `@/shared/ui/*` directly if no generic wrapper exists.
-   If a pattern repeats 2+ times, create a new generic component.
-   Update `@/shared/components/index.ts` public API when adding generics.

---
