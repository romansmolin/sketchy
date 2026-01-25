# Folder Structure

**Purpose**: Define the canonical directory layout for this boilerplate so contributors and LLMs place code consistently without breaking Feature-Sliced Design (FSD) boundaries.
**Audience**: Developers and LLMs working with this codebase.
**Last Updated**: 2026-01-24
**Related Docs**:

-   [Project Architecture](./project-architecture.md)
-   [Project Tech Stack](./project-tech-stack.md)
-   [TODO: Setup and Commands](./setup-and-commands.md)

---

## Table of Contents

-   [Structure Principles](#structure-principles)
-   [Root Layout](#root-layout)
-   [Source Layout](#source-layout)
-   [Layer Responsibilities](#layer-responsibilities)
-   [Canonical Slice Template](#canonical-slice-template)
-   [Server Modules Inside Entities](#server-modules-inside-entities)
-   [Client API Modules](#client-api-modules)
-   [Shared Cross-Cutting Layout](#shared-cross-cutting-layout)
-   [Marketing and Section Variants](#marketing-and-section-variants)
-   [Where To Put What](#where-to-put-what)
-   [Naming Rules](#naming-rules)
-   [Do and Don’t](#do-and-dont)

---

## Structure Principles

-   Everything under `src/` uses **kebab-case** names.
-   Folders represent stable concepts:
    -   `entities/` = domain ownership
    -   `features/` = user actions/workflows
    -   `widgets/` = page blocks and section variants
    -   `shared/` = cross-cutting utilities
    -   `app/` = Next.js boundary
-   Keep `src/app/` thin.
-   Cross-slice imports must go through slice `index.ts`.
-   This document intentionally avoids real entity/feature names to prevent misleading LLMs.

---

## Root Layout

> This is the expected high-level repo layout. Some folders may be optional depending on your setup.

```text
.
├── docs/
│   └── llm/
│       ├── project-tech-stack.md
│       ├── project-architecture.md
│       ├── folder-structure.md
│       └── [TODO: other docs]
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── public/
├── src/
├── tests/
│   └── e2e/
├── .env.example
├── next.config.js
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── [TODO: sentry configs if present]
```

---

## Source Layout

> Canonical `src/` layout.

```text
src/
├── app/
│   ├── (marketing)/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── (public)/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── (app)/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   │
│   ├── api/
│   │   ├── <resource-a>/route.ts
│   │   ├── <resource-a>/[id]/route.ts
│   │   ├── <resource-b>/route.ts
│   │   └── <resource-b>/[id]/route.ts
│   │
│   ├── actions/
│   │   ├── <domain-a>.actions.ts
│   │   └── <domain-b>.actions.ts
│   │
│   ├── providers.tsx
│   ├── layout.tsx
│   └── globals.css
│
├── pages/
│   ├── <page-a>/
│   │   ├── ui/
│   │   │   └── page.tsx
│   │   └── index.ts
│   └── <page-b>/
│       ├── ui/
│       │   └── page.tsx
│       └── index.ts
│
├── widgets/
│   ├── <widget-a>/
│   │   ├── ui/
│   │   ├── model/
│   │   ├── lib/
│   │   └── index.ts
│   ├── <widget-b>/
│   │   ├── ui/
│   │   └── index.ts
│   │
│   └── sections/
│       ├── index.ts                    # Central public API for all sections
│       │
│       ├── hero-section/
│       │   ├── ui/
│       │   │   ├── hero-section.tsx
│       │   │   └── variants/
│       │   │       ├── variant-01.tsx
│       │   │       ├── variant-02.tsx
│       │   │       └── variant-03.tsx
│       │   ├── model/
│       │   │   └── types.ts
│       │   ├── lib/
│       │   │   └── hero-section.helpers.ts
│       │   └── index.ts
│       │
│       ├── feature-section/
│       │   ├── ui/
│       │   │   ├── feature-section.tsx
│       │   │   └── variants/
│       │   │       ├── variant-01.tsx
│       │   │       └── variant-02.tsx
│       │   ├── model/
│       │   │   └── types.ts
│       │   └── index.ts
│       │
│       ├── about-section/
│       ├── faq-section/
│       ├── demo-section/
│       └── testimonials-section/
│
├── features/
│   ├── <feature-a>/
│   │   ├── ui/
│   │   ├── model/
│   │   ├── contracts/
│   │   ├── application/
│   │   ├── lib/
│   │   └── index.ts
│   └── <feature-b>/
│       ├── ui/
│       ├── application/
│       └── index.ts
│
├── entities/
│   ├── <entity-a>/
│   │   ├── model/
│   │   ├── ui/
│   │   ├── lib/
│   │   ├── api/
│   │   │   ├── client/
│   │   │   │   ├── endpoints.ts
│   │   │   │   ├── services/                 # Axios services (used from RTK Query queryFn)
│   │   │   │   └── index.ts
│   │   │   └── server/
│   │   │       ├── contracts/
│   │   │       ├── controller/
│   │   │       ├── use-cases/
│   │   │       ├── interfaces/
│   │   │       ├── repositories/
│   │   │       ├── adapters/
│   │   │       └── index.ts
│   │   └── index.ts
│   └── <entity-b>/
│       └── ...
│
└── shared/
    ├── api/
    │   ├── client/
    │   ├── server/
    │   └── index.ts
    ├── config/
    │   ├── env.ts
    │   └── index.ts
    ├── lib/
    │   ├── di/
    │   │   ├── tokens.ts
    │   │   ├── container.server.ts
    │   │   └── index.ts
    │   ├── ai/
    │   │   ├── openai/
    │   │   │   ├── openai.client.ts
    │   │   │   ├── openai.models.ts
    │   │   │   ├── openai.errors.ts
    │   │   │   └── index.ts
    │   │   ├── prompts/
    │   │   │   ├── prompt-templates.ts
    │   │   │   └── index.ts
    │   │   ├── structured-outputs/
    │   │   │   ├── schemas.ts
    │   │   │   └── index.ts
    │   │   └── index.ts
    │   ├── database/
    │   ├── monitoring/
    │   ├── validation/
    │   └── index.ts
    ├── ui/
    │   ├── components/
    │   ├── layouts/
    │   ├── atoms/
    │   ├── animations/
    │   └── index.ts
    └── types/
        └── index.ts
```

---

## Layer Responsibilities

### `app/`

-   Next.js routing, layouts, route groups.
-   Route handlers and server actions as adapters.

### `pages/`

-   Optional FSD pages modules.
-   Used to structure complex pages as modules.

### `widgets/`

-   Page-level blocks.
-   `widgets/sections/` contains high-level reusable sections with variants (hero, faq, etc.).

### `features/`

-   User actions/workflows.
-   Orchestrates entities.

### `entities/`

-   Domain ownership.
-   Can include server-side controller/use-case/repository inside the entity.

### `shared/`

-   Cross-cutting primitives.
-   No imports from upper layers.

---

## Canonical Slice Template

Every slice must follow these rules:

-   Has an `index.ts` that exports its public API.
-   Contains only subfolders that match responsibilities.
-   Uses kebab-case.

Template:

```text
<slice>/
├── ui/
├── model/
├── lib/
└── index.ts
```

Notes:

-   `model/` is optional.
-   `lib/` is optional.
-   Only expose required modules via `index.ts`.

---

## Server Modules Inside Entities

This boilerplate places server-side clean modules inside `entities/<entity>/api/server/`.

Subfolders:

-   `controller/`: boundary parsing and response mapping
-   `contracts/`: Zod DTOs
-   `use-cases/`: business rules
-   `interfaces/`: abstractions used by use-cases
-   `repositories/`: Prisma implementations
-   `adapters/`: external integrations

Rules:

-   Use-cases must not import Next.js.
-   Use-cases must not import Prisma.
-   Repositories must be server-only.

---

## Client API Modules

Client-side access is standardized to:

-   Axios services (data-only) in `*/api/client/services/`
-   RTK Query endpoints (queryFn) in `*/api/client/endpoints.ts`

Rules:

-   UI must not call Axios directly.
-   RTK Query endpoints must call services via `queryFn`.

---

## Shared Cross-Cutting Layout

`shared/` is split into stable domains.

Recommended layout:

-   `shared/api/client/`:
    -   RTK Query base slice
    -   Axios instance and interceptors
-   `shared/lib/database/`: Prisma singleton
-   `shared/lib/di/`: DI container and tokens
-   `shared/lib/ai/`: OpenAI client, prompts, and structured output helpers (server-only)
-   `shared/lib/storage/`: S3 wrappers (server-only)
-   `shared/ui/`: shadcn components and wrappers

Rules:

-   `shared/` must not import from `entities/`, `features/`, or `widgets/`.

---

## Marketing and Section Variants

High-level reusable sections (Hero, FAQ, Testimonials, etc.) must be placed in:

-   `widgets/sections/<section-name>/`

Recommended subfolders:

-   `ui/variants/`: each variant is a separate file.
-   `model/`: variant types and config.

Rules:

-   Sections are not "design system primitives".
-   Sections must not be imported by `shared/`.
-   Variants must be implemented as separate files under `ui/variants/` and selected by a stable `variant` prop.

### Concrete Example: Hero Section

The hero section demonstrates the proper structure for section variants:

```text
widgets/
└── sections/
    └── hero-section/
        ├── model/
        │   └── types.ts                # HeroVariant type, HeroSectionProps
        ├── ui/
        │   ├── hero-section.tsx        # Main component with variant switching
        │   └── variants/
        │       └── variant-01.tsx      # First variant implementation
        └── index.ts                    # Public API exports
```

**Central sections public API:**

All sections are exported through a central public API:

```typescript
// In src/widgets/sections/index.ts
export { HeroSection } from './hero-section'
export type { HeroSectionProps, HeroVariant } from './hero-section'

// Future sections:
// export { FaqSection } from './faq-section'
// export { TestimonialsSection } from './testimonials-section'
```

**Usage in pages:**

```typescript
// In src/app/page.tsx
import { HeroSection } from '@/widgets/sections'

export default function Home() {
    return (
        <main>
            <HeroSection variant="variant-01" />
        </main>
    )
}
```

**Adding new variants to existing section:**

1. Create `ui/variants/variant-02.tsx` with new design
2. Update `model/types.ts` to add `'variant-02'` to `HeroVariant` type
3. Add case in `ui/hero-section.tsx` switch statement

**Adding a completely new section:**

1. Create folder structure under `widgets/sections/<section-name>/`
2. Follow the same pattern as `hero-section/`
3. **Update `widgets/sections/index.ts`** to export the new section
4. Import from `@/widgets/sections` in your pages

**Key principles:**

-   Each variant is self-contained in its own file
-   Main component (`hero-section.tsx`) handles variant selection via switch
-   Variant prop controls which design is rendered
-   Types are centralized in `model/types.ts`
-   Only public API is exported through `index.ts`

---

## Where To Put What

Use this table to place new code.

| What you’re adding       | Put it here                                      | Notes                                |
| ------------------------ | ------------------------------------------------ | ------------------------------------ |
| New page route           | `src/app/**`                                     | Keep thin; compose widgets/features. |
| New API endpoint         | `src/app/api/**/route.ts`                        | Adapter only.                        |
| New server action        | `src/app/actions/**`                             | Adapter only.                        |
| New domain model         | `src/entities/<entity>/model/`                   | Types, invariants, helpers.          |
| New business rule        | `src/entities/<entity>/api/server/use-cases/`    | No Next/Prisma imports.              |
| New DTO schema           | `contracts/` folders                             | Zod boundary schemas.                |
| New DB access            | `src/entities/<entity>/api/server/repositories/` | Prisma only here.                    |
| New external integration | `src/entities/<entity>/api/server/adapters/`     | Inject via interfaces.               |
| New client fetch         | `src/entities/<entity>/api/client/`              | RTK endpoints + services.            |
| New reusable section     | `src/widgets/sections/`                          | Variants live here.                  |
| New UI primitive/wrapper | `src/shared/ui/`                                 | shadcn + wrappers.                   |

---

## Naming Rules

-   Use kebab-case for all names under `src/`.
-   Prefer descriptive, stable folder names.
-   Suffix conventions:
    -   Controllers: `*.controller.ts`
    -   Use-cases: `*.usecase.ts`
    -   Interfaces: `*.interface.ts`
    -   Repositories: `*.repository.ts`
    -   Adapters: `*.adapter.ts`

---

## Do and Don’t

### Do

-   Keep boundaries strict.
-   Export from `index.ts` only what must be public.
-   Keep `src/app/` thin.
-   Place reusable sections under `widgets/sections/`.

### Don’t

-   Don’t put business logic in route handlers.
-   Don’t use Prisma outside repositories.
-   Don’t call Axios directly from UI.
-   Don’t bypass slice `index.ts`.

---

[TODO: After `setup-and-commands.md` is created, replace the TODO link in the header with the real link.]
