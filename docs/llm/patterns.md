# Patterns

**Purpose**: Provide a practical, enforceable set of patterns (and anti-patterns) for implementing features in this boilerplate across frontend and backend.
**Audience**: Developers and LLMs implementing UI, API, and server modules.
**Last Updated**: 2026-01-26
**Related Docs**:

-   [Project Architecture](./project-architecture.md)
-   [Folder Structure](./folder-structure.md)
-   [Naming Conventions](./naming-conventions.md)
-   [Client vs Server Separation](./client-vs-server.md)
-   [API Guidelines](./api-guidelines.md)
-   [shadcn Wrappers](./shadcn-wrappers.md)
-   [Dependency Injection with Inversify](./dependency-injection-inversify.md)
-   [Testing Strategy](./testing-strategy.md)
-   [Prisma ORM and PostgreSQL](./prisma-postgres.md)

---

## Table of Contents

-   [Frontend Patterns](#frontend-patterns)
    -   [Composition Patterns](#composition-patterns)
    -   [Generic Components as Wrappers](#generic-components-as-wrappers)
    -   [Low Coupling, High Cohesion](#low-coupling-high-cohesion)
    -   [Logic Isolation in Hooks](#logic-isolation-in-hooks)
    -   [Dependency Injection Using Props](#dependency-injection-using-props)
    -   [Single Responsibility](#single-responsibility)
    -   [Frontend Anti-Patterns](#frontend-anti-patterns)
-   [Backend Patterns](#backend-patterns)
    -   [Dependency Injection](#dependency-injection)
    -   [Factories](#factories)
    -   [Singletons](#singletons)
    -   [Adapters](#adapters)
    -   [SOLID Rules](#solid-rules)
    -   [Backend Anti-Patterns](#backend-anti-patterns)
-   [Definition of Done](#definition-of-done)

---

## Frontend Patterns

Frontend in this repo follows FSD slicing:

-   `pages/` (optional)
-   `widgets/` (composition)
-   `features/` (business actions/flows)
-   `entities/` (domain UI + client API modules)
-   `shared/` (cross-cutting)

Rules:

-   UI is composed from smaller building blocks.
-   UI does not own business rules.
-   UI does not call Axios directly.

---

## Composition Patterns

Composition is the default approach for widgets and page sections.

Rules:

-   A widget composes `entities/` UI + `features/` actions.
-   A widget owns layout and “what goes where”.
-   A feature owns “what happens when user clicks”.
-   An entity owns “how the entity is displayed”.

### Example: widget composing entity UI + feature action

File example (format): `src/widgets/<widget>/ui/<widget>.tsx`

```tsx
import React from 'react'

import { Account, AccountCard } from '@/entities/account'
import { DeleteAccountButton } from '@/features/account/delete-account'
import { If } from '@/shared/components/if'

import { AccountsGridEmptyState } from './accounts-grid-empty-state'

const AccountsGrid = async ({ accounts }: { accounts: Account[] }) => {
    return (
        <If condition={accounts.length > 0} fallback={<AccountsGridEmptyState />}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {accounts.map((account: Account) => (
                    <AccountCard
                        key={account.id}
                        account={account}
                        deleteButton={
                            <DeleteAccountButton
                                accountId={account.id}
                                provider={account.platform}
                            />
                        }
                    />
                ))}
            </div>
        </If>
    )
}

export default AccountsGrid
```

What this pattern enforces:

-   `AccountCard` (entity UI) remains reusable.
-   Delete action is a `feature` and is injected into the card via prop.
-   Widget controls the grid layout and empty state.
-   Conditional rendering is centralized with a shared `If` helper.

Rules derived from the pattern:

-   Widgets may pass “action components” into entity UI via props.
-   Entities must not import features.
-   Features may import entities.

---

## Generic Components as Wrappers

A “generic component” is a shared UI wrapper around primitives (typically shadcn) to reduce boilerplate and standardize UI behavior.

Rules:

-   Wrappers live under `src/shared/ui/**`.
-   Wrappers are UI-only.
-   Wrappers do not fetch data.
-   Wrappers do not import `entities/` or `features/`.

Use cases:

-   dialogs, drawers, confirm modals
-   form field wrappers
-   toast patterns
-   table primitives

See [shadcn Wrappers](./shadcn-wrappers.md).

---

## Low Coupling, High Cohesion

### Low coupling

Low coupling means modules do not know more than necessary about each other.

Rules:

-   `entities/` must not import from `features/`.
-   `shared/` must not import from `entities/`, `features/`, `widgets/`, or `pages/`.
-   Cross-slice imports must go through each slice `index.ts`.

### High cohesion

High cohesion means a folder/module contains things that change for the same reason.

Rules:

-   Place related UI + client API + model in the same slice.
-   Avoid “misc” folders (`common/`, `stuff/`, large `helpers.ts`).
-   Avoid dumping logic into one `index.ts`.

---

## Logic Isolation in Hooks

Complex UI logic must be isolated into hooks.

Rules:

-   Hooks live near the UI that uses them.
-   Hooks must not import server-only modules.
-   Hooks must not perform direct Axios calls (use RTK Query hooks or trigger actions).
-   Page views must delegate state and side effects to hooks (no god components).

Recommended placement:

-   `features/<feature>/model/` for feature state + hooks
-   `widgets/<widget>/model/` for widget-only hooks
-   `shared/lib/` for cross-cutting hooks only if truly generic

Naming:

-   `use-<thing>.ts` (kebab-case file)
-   `useThing` (camelCase export)

Anti-pattern:

-   one “mega hook” used across unrelated UI.

---

## Dependency Injection Using Props

DI on the frontend is done via props (composition), not via global service locators.

Rules:

-   Pass components, callbacks, and “slots” via props.
-   Prefer named slots over `children` when structure is fixed.

Examples of prop DI:

-   passing a `deleteButton` slot into an entity card
-   passing `onSubmit` handler into a form UI component
-   passing `renderItem` into a list UI component

Rules:

-   Entity UI receives feature actions via props.
-   Widget decides which feature action to inject.

Anti-pattern:

-   entity UI importing feature actions directly.

---

## Single Responsibility

A module should have one reason to change.

Rules:

-   Widget: layout + composition.
-   Feature: business action or flow.
-   Entity: domain representation and domain client access.
-   Shared: primitives and cross-cutting.

If a file grows too large:

-   split by responsibility
-   split by rendering vs logic
-   extract variants (for sections)

---

## Frontend Anti-Patterns

Do not do the following:

-   UI components calling Axios directly.
-   UI importing from `src/shared/lib/di/**`.
-   Entities importing features.
-   Sharing state between unrelated widgets via global stores by default.
-   Using CSS selectors in E2E tests instead of `data-testid`.
-   Page routes or views that contain feature logic instead of hooks.

Specific anti-pattern examples:

-   “smart entity card” that imports and runs delete mutation internally.
-   route handler logic leaking into client components.
-   exposing internal slice paths via deep imports.

---

## Backend Patterns

Backend lives inside Next.js Route Handlers and server modules. The internal server architecture follows:

-   route handler (adapter)
-   controller (input parsing + mapping)
-   use-case (business rules)
-   repository (persistence)
-   adapter (external services)

Rules:

-   Route handlers are thin.
-   Use-cases depend on interfaces.
-   Prisma is used only in repositories.

See:

-   [API Guidelines](./api-guidelines.md)
-   [Prisma ORM and PostgreSQL](./prisma-postgres.md)

---

## Dependency Injection

The repo uses Inversify to wire server dependencies.

Rules:

-   Resolve DI only at the edge (route handlers / server actions).
-   Do not resolve DI inside use-cases, repositories, adapters, controllers.
-   Bind interfaces to implementations in `container.server.ts`.

See [Dependency Injection with Inversify](./dependency-injection-inversify.md).

---

## Factories

Factories are allowed when:

-   class-based DI becomes too heavy
-   you need simple wiring for MVP

Rules:

-   Factories must be deterministic.
-   Factories must accept dependencies explicitly.
-   Factories must not hide side effects.

Recommended usage:

-   creating “pure” use-case instances for local composition
-   constructing adapters with configuration

Anti-pattern:

-   factory that reads env vars randomly inside every call.

---

## Singletons

Singletons are allowed for:

-   Prisma client
-   DI container instance
-   SDK clients that are safe to reuse (OpenAI client, S3 client)

Rules:

-   Singleton must not store request-specific state.
-   Singleton must be server-only.

Recommended:

-   `shared/lib/database/prisma`
-   `shared/lib/di/container.server.ts`
-   `shared/lib/ai/openai/openai.client.ts`

---

## Adapters

Adapters wrap external services.

Examples:

-   OpenAI adapter
-   S3 adapter
-   payment adapter

Rules:

-   Adapters implement interfaces.
-   Adapters are injected into use-cases.
-   Adapters are server-only.
-   Adapters must normalize third-party errors.

Anti-pattern:

-   calling SDKs directly from controllers or route handlers.

---

## SOLID Rules

SOLID is enforced at the server module boundary.

### S — Single Responsibility

-   controller parses + maps
-   use-case orchestrates business rules
-   repository persists
-   adapter integrates external services

### O — Open/Closed

-   add new behaviors via new implementations bound to interfaces
-   avoid modifying existing core flows for every new integration

### L — Liskov Substitution

-   any implementation must satisfy the interface contract
-   do not create “fake” implementations that violate semantics

### I — Interface Segregation

-   prefer small interfaces by capability
-   avoid one “GodRepository” interface

### D — Dependency Inversion

-   use-cases depend on interfaces
-   implementations depend on tech

---

## Backend Anti-Patterns

Do not do the following:

-   Prisma queries outside repositories.
-   Business logic in route handlers.
-   Adapters called directly from route handlers.
-   Using the DI container as a service locator in use-cases.
-   Throwing raw SDK/ORM errors to the client.

---

## Definition of Done

A change is considered complete only when:

Frontend:

-   [ ] UI follows composition rules (widgets compose entity UI + feature actions).
-   [ ] No entity imports features.
-   [ ] Any reusable UI boilerplate is extracted into a shared wrapper when appropriate.

Backend:

-   [ ] Route handler is a thin adapter.
-   [ ] DTO validation is performed at the boundary (controller).
-   [ ] Use-case holds business rules and depends on interfaces.
-   [ ] Prisma queries exist only in repositories.
-   [ ] External SDK calls exist only in adapters.
-   [ ] DI is resolved only at edges.

Testing:

-   [ ] E2E tests verify the UI flow for the feature.
-   [ ] Unit tests are not added unless explicitly requested.
