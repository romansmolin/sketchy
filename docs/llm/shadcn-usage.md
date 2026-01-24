# shadcn/ui Usage

**Purpose**: Define how `shadcn/ui` is installed, organized, wrapped, and consumed in this boilerplate without breaking architecture boundaries or creating import chaos.
**Audience**: Frontend developers and LLMs working with UI in this codebase.
**Last Updated**: 2026-01-24
**Related Docs**:

-   [Project Tech Stack](./project-tech-stack.md)
-   [Project Architecture](./project-architecture.md)
-   [Folder Structure](./folder-structure.md)
-   [Naming Conventions](./naming-conventions.md)

---

## Table of Contents

-   [Scope](#scope)
-   [Core Principles](#core-principles)
-   [Canonical Locations](#canonical-locations)
-   [Import Rules](#import-rules)
-   [Installation and Component Generation](#installation-and-component-generation)
-   [Configuration Rules](#configuration-rules)
-   [Wrappers and Composition](#wrappers-and-composition)
-   [When to Create a Wrapper](#when-to-create-a-wrapper)
-   [When Not to Create a Wrapper](#when-not-to-create-a-wrapper)
-   [Theming and Styling Rules](#theming-and-styling-rules)
-   [Accessibility Rules](#accessibility-rules)
-   [Upgrade and Maintenance Rules](#upgrade-and-maintenance-rules)
-   [Anti-Patterns to Avoid](#anti-patterns-to-avoid)
-   [Checklist](#checklist)

---

## Scope

This document covers:

-   Where shadcn components live.
-   How they are imported.
-   When and how to wrap shadcn components.
-   Styling/theming conventions in this repo.

This document does not cover:

-   Tailwind configuration details (see [Project Tech Stack](./project-tech-stack.md)).
-   Concrete UI examples or page implementations.

---

## Core Principles

-   **Single source of truth for UI primitives**: shadcn components are treated as repo-owned code.
-   **Centralized imports**: consuming code must import UI primitives via `shared/ui` (not deep paths).
-   **Thin wrappers**: wrappers should standardize API and styling, not add business logic.
-   **No business logic in UI primitives**: business rules belong in `features/` and `entities/`.

---

## Canonical Locations

### Required directories

-   shadcn components and wrappers: `src/shared/ui/components/`
-   shared UI exports: `src/shared/ui/index.ts`

### Optional directories

-   atomic reusable primitives (repo-specific): `src/shared/ui/atoms/`
-   layouts (app-level reusable layouts): `src/shared/ui/layouts/`

Rules:

-   shadcn-generated components must be stored under `src/shared/ui/components/`.
-   Repo-specific wrappers or “generic components” must also live under `src/shared/ui/`.

---

## Import Rules

### Hard rule

-   Do not deep-import shadcn components from arbitrary paths.

Allowed:

-   `import { Button } from '@/shared/ui'`
-   `import { Dialog } from '@/shared/ui'`

Disallowed:

-   Importing from `@/shared/ui/components/button` directly in feature/widget/page code.

Rationale:

-   Centralized exports prevent path drift and make refactors safe.

---

## Installation and Component Generation

### Installation ownership

-   shadcn/ui must be installed and managed at the repository level.
-   Generated components are committed to git.

### Adding a new shadcn component

Prerequisites:

-   Node.js installed (see setup docs).
-   shadcn configured for this repo.

Command:

```bash
npx shadcn-ui@latest add <component>
```

Expected output:

```text
✔ Installing: <component>
✔ Done
```

Rules:

-   After generation, update `src/shared/ui/index.ts` to export the component.
-   Do not modify generated code unless required by repo standards.

[TODO: Confirm whether this repo uses `shadcn-ui` or the newer `shadcn` CLI name and update the command accordingly.]

---

## Configuration Rules

shadcn configuration typically affects:

-   component directory
-   import aliases
-   tailwind config
-   css variables / theme

Rules:

-   Do not change shadcn output directory away from `src/shared/ui/components/`.
-   Any alias changes must be reflected in `tsconfig.json`.
-   Any theme changes must remain compatible with Tailwind + CSS variables approach.

[TODO: Document the exact `components.json` used by this repo (path and key fields).]

---

## Wrappers and Composition

This repo uses shadcn primitives as a base and optionally adds wrappers.

### Wrapper purpose

Wrappers exist to:

-   Standardize props and default styling.
-   Add consistent sizing variants.
-   Add cross-app conventions (e.g., loading state styling).
-   Provide a stable API for the rest of the app.

Wrappers must not:

-   Contain business rules.
-   Fetch data.
-   Depend on `entities/` or `features/`.

### Wrapper placement

-   Place wrappers under `src/shared/ui/`.
-   Export wrappers via `src/shared/ui/index.ts`.

---

## When to Create a Wrapper

Create a wrapper when at least one is true:

-   The component is used in many places and needs consistent styling.
-   The raw shadcn API is too flexible and causes inconsistent usage.
-   You need a stable API for LLM-generated code.
-   You need to enforce accessibility defaults (aria attributes, structure).

---

## When Not to Create a Wrapper

Do not create a wrapper when:

-   The component is used once or twice.
-   The customization is purely local to one widget.
-   The wrapper would only re-export the component with no added value.

---

## Theming and Styling Rules

-   Tailwind is the primary styling mechanism.
-   Prefer CSS variables for theme tokens.
-   Avoid ad-hoc styling divergence:
    -   Prefer shared wrappers for consistent visual behavior.

Rules:

-   Do not duplicate theme tokens across multiple files.
-   Avoid global CSS for component-level styling unless required.

---

## Accessibility Rules

-   Prefer shadcn primitives for accessible defaults.
-   Do not remove ARIA attributes or semantic structure from shadcn components.
-   Any wrapper must preserve keyboard interactions and focus behavior.

Rules:

-   Any modal/dialog/popover must remain keyboard navigable.
-   Visible focus must not be removed.

---

## Upgrade and Maintenance Rules

shadcn components are repo-owned and may be edited.

Rules:

-   Prefer minimal edits; keep changes localized.
-   When upgrading shadcn components, verify:
    -   styling still matches design tokens
    -   accessibility behaviors are preserved
    -   imports still route through `src/shared/ui/index.ts`

---

## Anti-Patterns to Avoid

-   Deep-importing from `src/shared/ui/components/*` from non-shared code.
-   Creating wrappers that add business rules.
-   Styling divergence from one-off Tailwind classes repeated across many files.
-   Forking shadcn components unnecessarily.

---

## Checklist

Before merging UI changes:

-   [ ] shadcn components live in `src/shared/ui/components/`.
-   [ ] Consumers import from `@/shared/ui` (not deep paths).
-   [ ] Any wrappers live under `src/shared/ui/` and have no business logic.
-   [ ] `src/shared/ui/index.ts` exports are updated.
-   [ ] Accessibility behavior was not broken.
-   [ ] No repeated one-off styling that should be centralized.
