# Project Tech Stack

**Purpose**: Single-source reference for all technologies, libraries, and tools used in this boilerplate, including their responsibilities, boundaries, and integration points.
**Audience**: Developers and LLMs working with this codebase.
**Last Updated**: 2026-01-24
**Related Docs**:

-   [Project Architecture](./project-architecture.md)
-   [Folder Structure](./folder-structure.md)
-   [Setup and Commands](./setup-and-commands.md)

---

## Table of Contents

-   [Technology Overview](#technology-overview)
-   [Supported Versions](#supported-versions)
-   [Tech Stack by Domain](#tech-stack-by-domain)
-   [Core Application Stack](#core-application-stack)
-   [Data Layer](#data-layer)
-   [API and Networking](#api-and-networking)
-   [Validation and Type Safety](#validation-and-type-safety)
-   [Authentication and Security](#authentication-and-security)
-   [UI and Styling](#ui-and-styling)
-   [Animation](#animation)
-   [AI Integration](#ai-integration)
-   [Cloud Services](#cloud-services)
-   [Monitoring and Observability](#monitoring-and-observability)
-   [Developer Tooling](#developer-tooling)
-   [Testing](#testing)
-   [Integration Points](#integration-points)

---

## Technology Overview

This boilerplate is a full-stack TypeScript application based on **Next.js App Router**. The stack is chosen to support:

-   Consistent server/client boundaries in a single repo.
-   Type-safe data access and validation.
-   Clear modularity with Feature-Sliced Design (FSD) and a server-side clean flow (route handler → controller → use-case → repository).

This document focuses only on the **tech stack**: what each tool is for, where it lives, and how it should be used.

---

## Supported Versions

> These are the minimum versions this boilerplate is designed for. If the repo currently uses different versions, update this section to match the `package.json`.

-   Node.js: **18.17+** (recommended **20 LTS**)
-   Next.js: **14.x+** (App Router)
-   React: **18.x**
-   TypeScript: **5.x**
-   PostgreSQL: **14.x+**
-   Prisma: **5.x+**

[TODO: Confirm package manager in this repo: pnpm | npm | yarn]

---

## Tech Stack by Domain

| Domain        | Technologies                | Primary Responsibility                                  | Where It Lives                                                                                    |
| ------------- | --------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| App Framework | Next.js (App Router), React | Routing, SSR/RSC, server actions, API route handlers    | `src/app/`                                                                                        |
| Data Access   | Prisma ORM, PostgreSQL      | Database schema, migrations, type-safe queries          | `prisma/`, `src/shared/lib/database/`, `src/entities/*/api/server/repositories/`                  |
| Client Data   | RTK Query, Axios            | Client-side data fetching, caching, external HTTP calls | `src/shared/api/client/`, `src/entities/*/api/client/`                                            |
| Validation    | Zod                         | DTO validation, shared runtime schemas                  | `src/shared/lib/validation/`, `src/entities/*/api/server/contracts/`, `src/features/*/contracts/` |
| Auth          | Better Auth                 | Sessions, OAuth, protected routes                       | `src/shared/lib/auth/`, `src/app/api/auth/`, `src/middleware.ts`                                  |
| UI            | shadcn/ui, Tailwind CSS     | UI primitives, styling, design tokens                   | `src/shared/ui/`                                                                                  |
| Animations    | GSAP                        | Animations for sections and UI motion                   | `src/shared/ui/animations/`, `src/widgets/**/ui/`                                                 |
| AI            | OpenAI API                  | Server-side LLM calls and streaming                     | `src/shared/lib/ai/openai/`                                                                       |
| Storage       | AWS S3 (AWS SDK v3)         | Media storage, uploads, presigned URLs                  | `src/shared/lib/storage/`                                                                         |
| Monitoring    | Sentry                      | Error tracking for client/server/edge                   | `sentry.*.config.ts`, `src/shared/lib/monitoring/`                                                |
| Tooling       | ESLint, Prettier            | Linting and formatting                                  | root config files                                                                                 |
| Testing       | Playwright                  | End-to-end tests                                        | `tests/e2e/`, `playwright.config.ts`                                                              |

---

## Core Application Stack

### Next.js (App Router)

**Role**: Primary application framework.

**Used for**:

-   Route groups and layouts
-   Server Components (default)
-   Client Components (`'use client'`)
-   API Route Handlers (`src/app/api/**/route.ts`)
-   Server Actions (`src/app/actions/**`)

**Key locations**:

-   `src/app/`: layouts, pages, route groups
-   `src/app/api/`: HTTP API route handlers
-   `src/app/actions/`: server actions (optional)

**Server Action example (complete file)**
File: `src/app/actions/health.actions.ts`

```ts
'use server'

export async function getServerTime() {
    return { data: { iso: new Date().toISOString() } }
}
```

Restrictions:

-   Do not use Pages Router patterns: `pages/`, `getServerSideProps`, `getStaticProps`.
-   Treat route handlers as adapters (no business logic).

---

## Data Layer

### PostgreSQL

**Role**: Primary relational database.

### Prisma ORM

**Role**: Database toolkit and ORM.

**Key files**:

-   `prisma/schema.prisma`
-   `prisma/migrations/`
-   `prisma/seed.ts` (if used)

**Commands**:

```bash
npx prisma generate
npx prisma migrate dev --name init
npx prisma migrate deploy
npx prisma studio
```

Expected output (example):

```text
Prisma schema loaded from prisma/schema.prisma
...
```

**Prisma client singleton (complete file)**
File: `src/shared/lib/database/prisma.ts`

```ts
import 'server-only'
import { PrismaClient } from '@prisma/client'

declare global {
    // eslint-disable-next-line no-var
    var prisma: PrismaClient | undefined
}

export const prisma =
    globalThis.prisma ??
    new PrismaClient({
        log: ['error', 'warn'],
    })

if (process.env.NODE_ENV !== 'production') {
    globalThis.prisma = prisma
}
```

**Repository rule**:

-   All DB access goes through repositories under `src/entities/*/api/server/repositories/`.
-   Prisma must not be imported into Client Components.

Repository example (complete file; adjust model name to your schema):
File: `src/entities/<entity>/api/server/repositories/prisma-entity.repository.ts`

```ts
import 'server-only'
import { prisma } from '@/shared/lib/database/prisma'

export type EntityRecord = {
    id: string
    createdAt: Date
}

export class PrismaEntityRepository {
    async findById(id: string): Promise<EntityRecord | null> {
        // TEMPLATE: replace `entity` with your Prisma model name
        // Example: prisma.user.findUnique(...)
        const row = await (prisma as any).entity.findUnique({
            where: { id },
        })

        if (!row) return null

        return {
            id: row.id,
            createdAt: row.createdAt,
        }
    }
}
```

**Template note**:

-   The repository above is a template because Prisma model names depend on your schema.
-   Replace `(prisma as any).entity` with a real Prisma model call.

---

## API and Networking

### Axios

**Role**: HTTP client for external API calls.

```ts
import axios from 'axios'

export const apiClient = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_URL ?? '',
    timeout: 10_000,
    headers: {
        'Content-Type': 'application/json',
    },
})

apiClient.interceptors.response.use(
    (response) => response,
    (error) => Promise.reject(error),
)
```

Expected behavior:

-   If `NEXT_PUBLIC_API_URL` is empty, requests must supply absolute URLs.

### RTK Query

**Role**: Client-side API management (caching, invalidation, loading state).

**Use RTK Query for**:

-   Client Components calling internal endpoints under `src/app/api/**`

**Base API slice (complete file)**
File: `src/shared/api/client/api.ts`

```ts
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'

export const api = createApi({
    reducerPath: 'api',
    baseQuery: fetchBaseQuery({
        baseUrl: '/api',
        credentials: 'include',
    }),
    tagTypes: [],
    endpoints: () => ({}),
})
```

Endpoint module (complete file)
File: `src/entities/<entity>/api/client/endpoints.ts`

```ts
import { api } from '@/shared/api/client/api'

type ListResponse = { data: Array<{ id: string }> }

type CreateRequest = { name: string }

type CreateResponse = { data: { id: string; name: string } }

export const entityApi = api.injectEndpoints({
    endpoints: (build) => ({
        list: build.query<ListResponse, void>({
            query: () => '/<resource>',
        }),

        create: build.mutation<CreateResponse, CreateRequest>({
            query: (body) => ({
                url: '/<resource>',
                method: 'POST',
                body,
            }),
        }),
    }),
})

export const { useListQuery, useCreateMutation } = entityApi
```

Restrictions:

-   Use RTK Query only in Client Components.
-   For SSR/RSC data loading, call server-side use-cases/repositories directly.

---

## Validation and Type Safety

### Zod

**Role**: Runtime validation and schema definition.

**Where schemas live**:

-   `src/entities/*/api/server/contracts/` (API DTOs)
-   `src/features/*/contracts/` (feature schemas)
-   `src/shared/lib/validation/` (shared)

DTO example (complete file)
File: `src/entities/<entity>/api/server/contracts/create-entity.dto.ts`

```ts
import { z } from 'zod'

export const createEntityDtoSchema = z.object({
    name: z.string().min(1).max(100),
})

export type CreateEntityDto = z.infer<typeof createEntityDtoSchema>
```

Boundary validation example (complete file)
File: `src/entities/<entity>/api/server/controller/create-entity.controller.ts`

```ts
import { createEntityDtoSchema } from '../contracts/create-entity.dto'

type ControllerResult = {
    status: number
    body: unknown
}

export class CreateEntityController {
    async handle(input: unknown): Promise<ControllerResult> {
        const parsed = createEntityDtoSchema.safeParse(input)

        if (!parsed.success) {
            return {
                status: 400,
                body: {
                    error: {
                        code: 'VALIDATION_ERROR',
                        message: 'Invalid request body',
                        details: parsed.error.flatten(),
                    },
                },
            }
        }

        return {
            status: 200,
            body: {
                data: { name: parsed.data.name },
            },
        }
    }
}
```

---

## Authentication and Security

### Better Auth

**Role**: Authentication and session management.

**Why this section is partially TODO**:

-   Auth libraries differ significantly in API and file placement.
-   This boilerplate standardizes where auth _belongs_, but you must confirm the exact Better Auth setup.

**Expected locations**:

-   Auth config: `src/shared/lib/auth/`
-   Auth route handler(s): `src/app/api/auth/**`
-   Middleware: `src/middleware.ts`

Required environment variables (example; confirm actual list):

-   `AUTH_SECRET`
-   `[TODO: OAuth provider env vars, if used]`

Server-side session rule:

-   Any sensitive operation must validate the session on the server.

Template: middleware guard (complete file, requires adapting to your auth lib)
File: `src/middleware.ts`

```ts
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
    // TEMPLATE: replace with Better Auth session lookup
    const isAuthenticated = Boolean(request.cookies.get('session'))

    const isProtectedPath = request.nextUrl.pathname.startsWith('/generate-image')

    if (isProtectedPath && !isAuthenticated) {
        const url = request.nextUrl.clone()
        url.pathname = '/login'
        return NextResponse.redirect(url)
    }

    return NextResponse.next()
}

export const config = {
    matcher: ['/dashboard/:path*'],
}
```

Template note:

-   Replace cookie logic with Better Auth session validation.

---

## UI and Styling

### shadcn/ui

**Role**: UI primitives.

**Expected location**:

-   `src/shared/ui/components/` (installed components)

Add a component (command):

```bash
npx shadcn-ui@latest add button
```

Expected output (example):

```text
✔ Installing: button
✔ Done
```

Usage (complete component file)
File: `src/shared/ui/examples/button-example.tsx`

```tsx
'use client'

import { Button } from '@/shared/ui/components/button'

export function ButtonExample() {
    return (
        <div className="flex gap-2">
            <Button variant="default">Default</Button>
            <Button variant="secondary">Secondary</Button>
        </div>
    )
}
```

Restrictions:

-   Do not import shadcn components from random paths.
-   Re-export stable UI primitives from `src/shared/ui/index.ts`.

### Tailwind CSS

**Role**: Utility-first styling.

Key files:

-   `tailwind.config.ts`
-   `src/app/globals.css`

Tailwind config (complete file)
File: `tailwind.config.ts`

```ts
import type { Config } from 'tailwindcss'

const config: Config = {
    darkMode: ['class'],
    content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
    theme: {
        extend: {},
    },
    plugins: [require('tailwindcss-animate')],
}

export default config
```

Restrictions:

-   Prefer Tailwind utilities over custom CSS.
-   Use CSS variables for theme values.

---

## Animation

### GSAP

**Role**: Animations for sections and interactions.

Expected location:

-   `src/shared/ui/animations/` (reusable hooks/utilities)

GSAP fade-in hook (complete file)
File: `src/shared/ui/animations/use-fade-in.ts`

```ts
'use client'

import { useEffect, useRef } from 'react'
import gsap from 'gsap'

export function useFadeIn() {
    const ref = useRef<HTMLDivElement | null>(null)

    useEffect(() => {
        if (!ref.current) return

        const tween = gsap.fromTo(
            ref.current,
            { opacity: 0, y: 10 },
            { opacity: 1, y: 0, duration: 0.4 },
        )

        return () => {
            tween.kill()
        }
    }, [])

    return ref
}
```

Restrictions:

-   Only use GSAP in Client Components (`'use client'`).
-   Always clean up animations on unmount.

---

## AI Integration

### OpenAI API

**Role**: Server-side LLM calls.

**Hard rules**:

-   Never expose `OPENAI_API_KEY` to client code.
-   All OpenAI calls must be server-only.

Expected location:

-   `src/shared/lib/ai/openai/`

OpenAI client factory (complete file)
File: `src/shared/lib/ai/openai/openai.client.ts`

```ts
import 'server-only'
import OpenAI from 'openai'

export function getOpenAiClient() {
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) throw new Error('OPENAI_API_KEY is not defined')

    return new OpenAI({ apiKey })
}
```

Simple text generation wrapper (complete file)
File: `src/shared/lib/ai/openai/generate-text.ts`

```ts
import 'server-only'
import { getOpenAiClient } from './openai.client'

export async function generateText(input: { model: string; prompt: string }) {
    const client = getOpenAiClient()

    const res = await client.responses.create({
        model: input.model,
        input: input.prompt,
    })

    return res
}
```

Route handler example returning OpenAI response id (complete file)
File: `src/app/api/ai/ping/route.ts`

```ts
import { NextResponse } from 'next/server'
import { generateText } from '@/shared/lib/ai/openai/generate-text'

export async function POST(req: Request) {
    const body = (await req.json()) as { prompt?: string }
    const prompt = body.prompt ?? 'Return the string: ok'

    const result = await generateText({
        model: '[TODO: specify canonical model id]',
        prompt,
    })

    return NextResponse.json({ data: { id: result.id } }, { status: 200 })
}
```

Expected output (example):

```text
HTTP/1.1 200 OK
...
{"data":{"id":"resp_..."}}
```

TODOs to confirm:

-   `[TODO: specify canonical OpenAI model id used by this repo]`
-   `[TODO: confirm whether streaming is required and which format is used]`

---

## Cloud Services

### AWS S3 (AWS SDK v3)

**Role**: Object storage for uploads/media.

Environment variables:

-   `AWS_REGION`
-   `AWS_ACCESS_KEY_ID`
-   `AWS_SECRET_ACCESS_KEY`
-   `AWS_S3_BUCKET`

S3 client (complete file)
File: `src/shared/lib/storage/s3.client.ts`

```ts
import 'server-only'
import { S3Client } from '@aws-sdk/client-s3'

export const s3Client = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID ?? '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? '',
    },
})
```

Presigned upload URL (complete file)
File: `src/shared/lib/storage/create-presigned-upload-url.ts`

```ts
import 'server-only'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { s3Client } from './s3.client'

export async function createPresignedUploadUrl(input: {
    bucket: string
    key: string
    contentType: string
    expiresInSeconds: number
}) {
    const command = new PutObjectCommand({
        Bucket: input.bucket,
        Key: input.key,
        ContentType: input.contentType,
    })

    const url = await getSignedUrl(s3Client, command, {
        expiresIn: input.expiresInSeconds,
    })

    return { data: { url } }
}
```

Restrictions:

-   Prefer presigned URLs for large uploads.
-   Validate content type and file size at the boundary.

---

## Monitoring and Observability

### Sentry

**Role**: Error tracking for client/server/edge.

Typical setup commands:

```bash
npm install @sentry/nextjs
npx @sentry/wizard@latest -i nextjs
```

Expected output (example):

```text
✔ Sentry has been configured!
```

Typical config files created by the wizard:

-   `sentry.client.config.ts`
-   `sentry.server.config.ts`
-   `sentry.edge.config.ts`

Restrictions:

-   Do not log secrets.
-   Prefer `captureException` for unexpected failures.

[TODO: Confirm whether Sentry wizard is used in this repo and where initialization lives.]

---

## Developer Tooling

### ESLint

**Role**: Linting and static analysis.

Run lint:

```bash
[TODO: package-manager] run lint
```

Expected output:

```text
[TODO: lint success output]
```

Restrictions:

-   Do not disable rules globally unless required.

### Prettier

**Role**: Formatting.

Format:

```bash
[TODO: package-manager] run format
```

Expected output:

```text
[TODO: format output]
```

---

## Testing

### Playwright

**Role**: End-to-end tests.

Install:

```bash
[TODO: package-manager] add -D @playwright/test
npx playwright install
```

Expected output (example):

```text
Downloading browsers...
...
```

Playwright config (complete file)
File: `playwright.config.ts`

```ts
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
    testDir: './tests/e2e',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 1 : undefined,
    reporter: 'html',
    use: {
        baseURL: 'http://localhost:3000',
        trace: 'on-first-retry',
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] },
        },
    ],
    webServer: {
        command: '[TODO: package-manager] run dev',
        url: 'http://localhost:3000',
        reuseExistingServer: !process.env.CI,
    },
})
```

E2E test example (complete file)
File: `tests/e2e/health.spec.ts`

```ts
import { test, expect } from '@playwright/test'

test('health endpoint returns ok', async ({ request }) => {
    const res = await request.get('/api/health')
    expect(res.status()).toBe(200)
    await expect(res.json()).resolves.toEqual({ data: { status: 'ok' } })
})
```

Run tests:

```bash
[TODO: package-manager] run test:e2e
```

Expected output (example):

```text
1 passed
```

---

## Integration Points

This section lists how the main technologies connect.

### Client → Internal API

-   Client Component uses RTK Query hook.
-   RTK Query calls `/api/<resource>`.
-   `src/app/api/<resource>/route.ts` delegates to controller/use-case.
-   Use-case calls repository.
-   Repository uses Prisma.

### Server Rendering (RSC/SSR) → Data Layer

-   Server Component calls a server-side use-case/repository.
-   Repository uses Prisma.
-   Result is rendered without client-side fetching.

### Auth → Protected Routes

-   Middleware blocks access to protected routes.
-   Server-side handlers re-check session for sensitive operations.

### AI → OpenAI

-   Route handler validates input.
-   Server-only OpenAI client executes request.
-   Response is returned as JSON (or streamed if implemented).

### Uploads → S3

-   Server creates presigned URL.
-   Client uploads to S3 directly.
-   Server stores metadata in PostgreSQL.

---

## Notes and TODOs

-   Replace all `[TODO: ...]` sections with the real repo values.
-   Do not add links to docs that do not exist.
-   Keep this file focused on tech stack responsibilities and integration points.

# Project Tech Stack

**Purpose**: Single-source reference for all technologies, libraries, and tools used in this boilerplate, including responsibilities, boundaries, and integration points.
**Audience**: Developers and LLMs working with this codebase.
**Last Updated**: 2026-01-24
**Related Docs**:

-   [Project Architecture](./project-architecture.md)
-   [Folder Structure](./folder-structure.md)
-   [Setup and Commands](./setup-and-commands.md)

---

## Table of Contents

-   [Technology Overview](#technology-overview)
-   [Supported Versions](#supported-versions)
-   [Tech Stack by Domain](#tech-stack-by-domain)
-   [Core Application Stack](#core-application-stack)
-   [Data Layer](#data-layer)
-   [API and Networking](#api-and-networking)
-   [Validation and Type Safety](#validation-and-type-safety)
-   [Authentication and Security](#authentication-and-security)
-   [UI and Styling](#ui-and-styling)
-   [Animation](#animation)
-   [AI Integration](#ai-integration)
-   [Cloud Services](#cloud-services)
-   [Monitoring and Observability](#monitoring-and-observability)
-   [Developer Tooling](#developer-tooling)
-   [Testing](#testing)
-   [Integration Points](#integration-points)

---

## Technology Overview

This boilerplate is a full-stack TypeScript application based on **Next.js App Router**.

The stack is selected to support:

-   Clear server/client boundaries inside a single repository.
-   Type-safe data access and runtime validation.
-   Modular structure using Feature-Sliced Design (FSD), with a server-side clean flow: route handler → controller → use-case → repository.

This document intentionally **does not include code examples**. All examples live in dedicated documentation files.

---

## Supported Versions

> These are minimum versions the boilerplate is designed for. Update this section to match the repo’s `package.json` and lockfile.

-   Node.js: 18.17+ (recommended 20 LTS)
-   Next.js: 14.x+ (App Router)
-   React: 18.x
-   TypeScript: 5.x
-   PostgreSQL: 14.x+
-   Prisma: 5.x+

[TODO: Confirm package manager used by this repo: pnpm | npm | yarn]

---

## Tech Stack by Domain

| Domain        | Technologies                     | Primary Responsibility                                                                                          | Where It Lives                                                                                    |
| ------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| App Framework | Next.js (App Router), React      | Routing, SSR/RSC, route groups, server actions, route handlers                                                  | `src/app/`                                                                                        |
| Data Access   | Prisma ORM, PostgreSQL           | Schema, migrations, type-safe DB access                                                                         | `prisma/`, `src/shared/lib/database/`, `src/entities/*/api/server/repositories/`                  |
| Client Data   | RTK Query, Axios (service layer) | Client-side API management (caching/invalidation) and HTTP calls via typed services used from RTK Query queryFn | `src/shared/api/client/`, `src/entities/*/api/client/`                                            |
| Validation    | Zod                              | Runtime DTO validation and shared schemas                                                                       | `src/shared/lib/validation/`, `src/entities/*/api/server/contracts/`, `src/features/*/contracts/` |
| Auth          | Better Auth                      | Sessions, OAuth, protected access                                                                               | `src/shared/lib/auth/`, `src/app/api/auth/`, `src/middleware.ts`                                  |
| UI            | shadcn/ui, Tailwind CSS          | UI primitives, styling, design tokens                                                                           | `src/shared/ui/`                                                                                  |
| Animations    | GSAP                             | UI motion/animations for client components                                                                      | `src/shared/ui/animations/`, `src/widgets/**/ui/`                                                 |
| AI            | OpenAI API                       | Server-side LLM calls                                                                                           | `src/shared/lib/ai/openai/`                                                                       |
| Storage       | AWS S3 (AWS SDK v3)              | Media storage, uploads, presigned URLs                                                                          | `src/shared/lib/storage/`                                                                         |
| Monitoring    | Sentry                           | Error tracking for client/server/edge                                                                           | `sentry.*.config.ts`, `src/shared/lib/monitoring/`                                                |
| Tooling       | ESLint, Prettier                 | Linting and formatting                                                                                          | root config files                                                                                 |
| Testing       | Playwright                       | End-to-end tests                                                                                                | `tests/e2e/`, `playwright.config.ts`                                                              |

---

## Core Application Stack

### Next.js (App Router)

**Role**: Primary application framework.

Used for:

-   Route groups, layouts, and pages.
-   React Server Components (default).
-   Client Components (`'use client'` where required).
-   Route Handlers (`src/app/api/**/route.ts`).
-   Server Actions (`src/app/actions/**`, if used).

Boundaries:

-   Treat `src/app/` as a framework boundary.
-   Route handlers and server actions must be **thin adapters** (no business rules, no persistence).
-   Business logic lives in `entities/` and `features/`, not in `src/app/`.

---

## Data Layer

### PostgreSQL

**Role**: Primary relational database.

Key points:

-   All DB credentials come from environment variables (e.g. `PRISMA_DATABASE_URL`).
-   No database access from Client Components.

### Prisma ORM

**Role**: Schema/migrations + type-safe query access.

Where it lives:

-   Schema and migrations: `prisma/`
-   Prisma client singleton: `src/shared/lib/database/`
-   Repositories: `src/entities/*/api/server/repositories/`

Rules:

-   Only repositories talk to Prisma.
-   Use-cases depend on interfaces, not Prisma.
-   If schema changes: create migrations; do not edit applied migrations.

---

## API and Networking

### Axios

**Role**: Low-level HTTP client used to build typed **service functions**.

Use Axios for:

-   Implementing reusable client-side service functions that call HTTP endpoints.
-   Calling third-party APIs when required.

Rules:

-   Do not call Axios directly from UI components.
-   All Axios calls must be wrapped by service functions.
-   Services must return **data**, not `AxiosResponse`.
-   Services must accept an optional abort signal to support cancellation.

Where it lives:

-   Shared Axios instance/config: `src/shared/api/client/`
-   Service functions:
    -   Entity services: `src/entities/*/api/client/services/`
    -   Feature services (only for cross-entity flows): `src/features/*/api/client/services/`

### RTK Query

**Role**: Client-side API state management (caching, invalidation, loading/error state).

How it is used in this boilerplate:

-   RTK Query endpoints should prefer `queryFn`.
-   `queryFn` must call a service function (Axios-based) and return:
    -   `{ data }` on success
    -   `{ error }` on failure (normalized)

Rules:

-   RTK Query hooks must only be used in Client Components.
-   Do not duplicate request logic inside endpoints; keep it inside services.
-   Normalize Axios errors into a single RTK Query error shape consistently.
-   Pass `api.signal` from `queryFn` into service calls to support cancellation.

Where it lives:

-   Base API slice: `src/shared/api/client/`
-   Entity endpoints: `src/entities/*/api/client/`

---

## Validation and Type Safety

### Zod

**Role**: Runtime validation of DTOs and shared schemas.

Where it lives:

-   Entity server DTOs: `src/entities/*/api/server/contracts/`
-   Feature DTOs: `src/features/*/contracts/`
-   Shared schemas: `src/shared/lib/validation/`

Rules:

-   Validate at boundaries (controllers / server actions / route handlers).
-   Do not trust `req.json()`.
-   Use DTO schemas as the source of truth for request/response shapes.

---

## Authentication and Security

### Better Auth

**Role**: Authentication and session management.

Expected locations:

-   Auth config: `src/shared/lib/auth/`
-   Auth routes: `src/app/api/auth/**`
-   Middleware (route protection): `src/middleware.ts`

Rules:

-   Any sensitive operation must validate the session on the server.
-   Do not use client-only checks for authorization.

[TODO: Confirm exact Better Auth configuration and required environment variables for this repo.]

---

## UI and Styling

### shadcn/ui

**Role**: UI primitives (button, dialog, input, etc.).

Where it lives:

-   Installed components and wrappers: `src/shared/ui/`

Rules:

-   Keep shadcn usage centralized via `shared/ui` exports.
-   Do not import shadcn components via ad-hoc paths.

### Tailwind CSS

**Role**: Utility-first styling.

Where it lives:

-   Config: `tailwind.config.ts`
-   Global styles: `src/app/globals.css`

Rules:

-   Prefer Tailwind utilities over custom CSS.
-   Prefer CSS variables for theme values.

---

## Animation

### GSAP

**Role**: Client-side animations for sections and UI motion.

Where it lives:

-   Reusable helpers: `src/shared/ui/animations/`
-   Component-specific animations: `src/widgets/**/ui/`

Rules:

-   Only use GSAP inside Client Components.
-   Always clean up animations on unmount.

---

## AI Integration

### OpenAI API

**Role**: Server-side LLM calls.

Hard rules:

-   Never expose `OPENAI_API_KEY` to the browser.
-   Create OpenAI clients only in server-only modules.

Where it lives:

-   `src/shared/lib/ai/openai/`

[TODO: Specify canonical model id(s) and whether streaming is required.]

---

## Cloud Services

### AWS S3 (AWS SDK v3)

**Role**: Object storage for uploads/media.

Where it lives:

-   `src/shared/lib/storage/`

Rules:

-   Prefer presigned URLs for uploads.
-   Validate content type and size at the server boundary.

[TODO: Confirm required AWS environment variables used by this repo (region, bucket, credentials, etc.).]

---

## Monitoring and Observability

### Sentry

**Role**: Error tracking for client/server/edge.

Where it lives:

-   Sentry config files: `sentry.*.config.ts`
-   Helpers/wrappers: `src/shared/lib/monitoring/`

Rules:

-   Do not log secrets.
-   Capture unexpected exceptions at boundaries.

[TODO: Confirm how Sentry is initialized and whether the Sentry wizard is used.]

---

## Developer Tooling

### ESLint

**Role**: Linting and static analysis.

Rules:

-   Do not disable rules globally unless required.

### Prettier

**Role**: Formatting.

Rules:

-   Formatting must be deterministic and enforced in CI.

[TODO: Confirm script names for lint/format/typecheck in `package.json`.]

---

## Testing

### Playwright

**Role**: End-to-end tests.

Where it lives:

-   Test files: `tests/e2e/`
-   Config: `playwright.config.ts`

Rules:

-   E2E tests must be stable and deterministic.
-   Prefer API-level checks where possible.

[TODO: Confirm whether unit tests are included (Jest or Vitest) and where they live.]

---

## Integration Points

This section describes the main “wiring” between technologies.

### Client → Internal API

-   Client Component uses RTK Query hook.
-   RTK Query calls `/api/<resource>`.
-   `src/app/api/<resource>/route.ts` delegates to controller/use-case.
-   Use-case calls repository.
-   Repository uses Prisma.

### Server Rendering (RSC/SSR) → Data Layer

-   Server Component calls a server-side use-case/repository.
-   Repository uses Prisma.
-   Result renders without client-side fetching.

### Auth → Protected Routes

-   Middleware blocks access to protected routes.
-   Server-side handlers re-check session for sensitive operations.

### AI → OpenAI

-   Route handler validates input.
-   Server-only OpenAI client executes request.
-   Response returns as JSON (or streamed if implemented).

### Uploads → S3

-   Server creates presigned URL.
-   Client uploads directly to S3.
-   Server stores metadata in PostgreSQL.

---

## Notes and TODOs

-   Replace all `[TODO: ...]` sections with real repo values.
-   Do not add links to docs that do not exist.
-   Keep this file focused on responsibilities and integration points (no code examples).
