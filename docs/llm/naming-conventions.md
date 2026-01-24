# Naming Conventions

**Purpose**: Define mandatory naming rules for files, folders, exports, and common artifacts to keep the codebase consistent, searchable, and LLM-friendly.
**Audience**: Developers and LLMs working with this codebase.
**Last Updated**: 2026-01-24
**Related Docs**:

-   [Folder Structure](./folder-structure.md)
-   [Project Architecture](./project-architecture.md)
-   [Project Tech Stack](./project-tech-stack.md)

---

## Table of Contents

-   [Global Rules](#global-rules)
-   [Folder and File Naming](#folder-and-file-naming)
-   [TypeScript and Exports](#typescript-and-exports)
-   [React Components](#react-components)
-   [Server Modules](#server-modules)
-   [Client API Modules](#client-api-modules)
-   [Zod Contracts and DTOs](#zod-contracts-and-dtos)
-   [RTK Query Endpoints](#rtk-query-endpoints)
-   [CSS and Tailwind](#css-and-tailwind)
-   [Variant Files](#variant-files)
-   [Index Files and Public API](#index-files-and-public-api)
-   [Forbidden Names and Patterns](#forbidden-names-and-patterns)
-   [Checklist](#checklist)

---

## Global Rules

-   Use **kebab-case** for all folders and filenames under `src/`.
-   Use **PascalCase** for React component names and exported UI symbols.
-   Use **camelCase** for variables, functions, and most non-exported identifiers.
-   Use **UPPER_SNAKE_CASE** only for environment variables and constants that are truly global.
-   Keep naming deterministic and searchable:
    -   Prefer explicit, stable names.
    -   Avoid overloaded terms.
    -   Avoid abbreviations unless they are domain standard.

---

## Folder and File Naming

### 1) Folders

-   Must be kebab-case.
-   Must represent a stable concept.

Examples of stable folder concepts:

-   `hero-section`
-   `feature-section`
-   `structured-outputs`
-   `use-cases`
-   `repositories`

### 2) Files

-   Must be kebab-case.
-   Must be explicit about purpose.
-   Prefer one main export per file.

Recommended suffixes:

-   UI: `*.tsx` (kebab-case filename)
-   TS modules: `*.ts` (kebab-case filename)

---

## TypeScript and Exports

### Naming

-   Interfaces: `I` prefix is optional. Prefer no `I` unless you already use it consistently in the repo.
-   Types: prefer `Xxx` / `XxxInput` / `XxxResult`.
-   Enums: prefer `Xxx` (TypeScript enum usage is optional; unions often preferred).

### Export style

-   Prefer named exports.
-   Avoid default exports except in Next.js framework-required files (`layout.tsx`, `page.tsx`, etc.).

---

## React Components

### Component names

-   Must be PascalCase.
-   Component file names must remain kebab-case.

### Component file placement

-   UI files belong under `ui/` folders within their slice.
-   High-level reusable sections belong under `widgets/sections/<section-name>/ui/`.

### Client vs Server

-   Client components must include `'use client'`.
-   Server components must not include `'use client'`.

---

## Server Modules

Server module filenames must communicate layer responsibility.

### Mandatory suffixes

| Module kind | Required filename suffix |
| ----------- | ------------------------ |
| Controller  | `*.controller.ts`        |
| Use-case    | `*.usecase.ts`           |
| Interface   | `*.interface.ts`         |
| Repository  | `*.repository.ts`        |
| Adapter     | `*.adapter.ts`           |

### Folder placement

-   Controllers: `entities/<entity>/api/server/controller/`
-   Use-cases: `entities/<entity>/api/server/use-cases/`
-   Interfaces: `entities/<entity>/api/server/interfaces/`
-   Repositories: `entities/<entity>/api/server/repositories/`
-   Adapters: `entities/<entity>/api/server/adapters/`

Rules:

-   Avoid combining multiple responsibilities in one file.
-   Keep naming aligned with the folder responsibility.

---

## Client API Modules

Client API naming must match the “services + endpoints” approach.

### Service functions

-   Folder: `*/api/client/services/`
-   Filenames: kebab-case, stable intent.
-   Prefer verb-based names for service functions (create, update, list, get, delete).

### Endpoint module

-   File: `*/api/client/endpoints.ts`
-   Filenames are fixed by convention:
    -   `endpoints.ts` for RTK Query injection.
    -   `index.ts` for public exports.

---

## Zod Contracts and DTOs

### Placement

-   Entity server DTOs: `entities/<entity>/api/server/contracts/`
-   Feature DTOs: `features/<feature>/contracts/`
-   Shared schemas: `shared/lib/validation/`

### Naming

-   Prefer intent-based schema file names:
    -   `create-<thing>.dto.ts`
    -   `update-<thing>.dto.ts`
    -   `list-<thing>.query.dto.ts`
-   Schema identifiers should end with `Schema`.
-   Inferred types should use the schema’s intent:
    -   `CreateXxxDto`
    -   `UpdateXxxDto`

Rules:

-   Keep DTO names stable; changing DTO names changes the API contract and affects multiple layers.

---

## RTK Query Endpoints

### Placement

-   Entity endpoints: `entities/<entity>/api/client/endpoints.ts`

### Naming rules

-   Endpoint names should be intent-based:
    -   queries: `getXxx`, `listXxx`, `searchXxx`
    -   mutations: `createXxx`, `updateXxx`, `deleteXxx`

### Tag names

-   Tag types should be plural and stable.
-   Tag ids must be deterministic.

---

## CSS and Tailwind

### File naming

-   Global styles live in `src/app/globals.css`.
-   Additional CSS files (if required) must be kebab-case.

### Tailwind class naming

-   Prefer consistent ordering (use formatter / plugin if configured).
-   Avoid inline style strings for reusable styling; use components or wrappers.

---

## Variant Files

Variants are implemented as separate files.

### Placement

-   `widgets/sections/<section-name>/ui/variants/`

### Naming

-   Variant files must use one stable convention.

Allowed conventions (pick one and enforce it repo-wide):

-   `variant-01.tsx`, `variant-02.tsx`, ...
-   `variant-a.tsx`, `variant-b.tsx`, ...

Rules:

-   Variant selection must be via a stable `variant` prop.
-   Avoid encoding business meaning into variant names if variants are only visual.

---

## Index Files and Public API

Each slice must have an `index.ts`.

Rules:

-   `index.ts` exports the slice public API.
-   Cross-slice imports must go through `index.ts`.
-   Do not deep-import internal files from other slices.

Naming:

-   Keep exported symbols stable.
-   Avoid exporting internal helpers not meant for other slices.

---

## Forbidden Names and Patterns

### Forbidden folder names

-   `processes/` (deprecated for this repo)
-   `utils/` at the root of a slice (prefer `lib/`)

### Forbidden file patterns

-   `index.ts` used as a dumping ground for implementation.
-   `helpers.ts` that grows into an unbounded mixed-responsibility file.
-   `common.ts` without a strict scope.

### Forbidden naming styles under `src/`

-   snake_case filenames.
-   camelCase folder names.
-   ambiguous short names:
    -   `data.ts`
    -   `stuff.ts`
    -   `tmp.ts`

---

## Checklist

Before merging any change:

-   [ ] New folders and files under `src/` are kebab-case.
-   [ ] React components are PascalCase exports.
-   [ ] Server modules use the correct suffixes.
-   [ ] DTO schema files are intent-based and live in `contracts/`.
-   [ ] RTK Query endpoints are in `endpoints.ts` and services are in `services/`.
-   [ ] Variants are separate files under `ui/variants/`.
-   [ ] Slice `index.ts` exports are updated and no deep imports were introduced.
