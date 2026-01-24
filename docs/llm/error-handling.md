# Error Handling

**Purpose**: Define a consistent error strategy across backend and frontend: stable error codes (CAPS enum), server-side async handler to bubble errors without try/catch in every layer, and client-side handling (Axios services + ErrorBoundary).
**Audience**: Backend/full-stack developers and LLMs implementing server modules, APIs, and UI.
**Last Updated**: 2026-01-24
**Related Docs**:

-   [API Guidelines](./api-guidelines.md)
-   [Patterns](./patterns.md)
-   [Anti-Patterns](./anti-patterns.md)
-   [Client vs Server Separation](./client-vs-server.md)
-   [Dependency Injection with Inversify](./dependency-injection-inversify.md)

---

## Table of Contents

-   [Core Rules](#core-rules)
-   [Error Codes](#error-codes)
-   [Backend Error Model](#backend-error-model)
-   [Backend Async Handler](#backend-async-handler)
-   [Throw Errors Consciously](#throw-errors-consciously)
-   [Mapping Errors to HTTP Responses](#mapping-errors-to-http-responses)
-   [Frontend Error Handling](#frontend-error-handling)
-   [ErrorBoundary](#errorboundary)
-   [Axios Services Error Normalization](#axios-services-error-normalization)
-   [Checklist](#checklist)

---

## Core Rules

-   Error codes must be **CAPS_LOCK enum values** defined in a shared location.
-   Backend must have a reusable **async handler** (HOC) that wraps API adapters and catches errors once.
-   Backend layers (repository → use-case → controller) must **throw errors consciously**.
-   Backend must return a **stable error shape**.
-   Frontend must:
    -   catch render/runtime UI errors with an **ErrorBoundary**
    -   handle backend errors in **Axios services** (used by RTK Query `queryFn`)

---

## Error Codes

### Location

Place error codes in the shared layer:

-   `src/shared/errors/error-codes.ts`

### Rules

-   Codes are **enum values** in **SCREAMING_SNAKE_CASE**.
-   Codes are stable. Do not rename codes after they are used by UI.
-   Codes must not contain user PII.

### File

`src/shared/errors/error-codes.ts`

```ts
// src/shared/errors/error-codes.ts

export enum ERROR_CODE {
    // validation
    VALIDATION_ERROR = 'VALIDATION_ERROR',

    // auth
    AUTH_REQUIRED = 'AUTH_REQUIRED',
    FORBIDDEN = 'FORBIDDEN',

    // common
    NOT_FOUND = 'NOT_FOUND',
    CONFLICT = 'CONFLICT',
    DOMAIN_RULE_VIOLATION = 'DOMAIN_RULE_VIOLATION',

    // infrastructure
    EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',

    // fallback
    INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
}
```

---

## Backend Error Model

### Location

-   `src/shared/errors/base-error.ts`
-   `src/shared/errors/app-error.ts`

### Rules

-   Do not throw strings.
-   Do not throw raw ORM/SDK errors past controllers.
-   Use typed errors with a stable `ERROR_CODE`.

### Files

`src/shared/errors/base-error.ts`

```ts
// src/shared/errors/base-error.ts

import { ERROR_CODE } from '@/shared/errors/error-codes'

export type ErrorField = {
    field: string
    errorCode: ERROR_CODE | string
}

export type ErrorResponseBody = {
    error: {
        code: ERROR_CODE | string
        message: string
        details?: {
            fields?: ErrorField[]
            [key: string]: unknown
        }
        requestId: string
    }
    meta: {
        requestId: string
    }
}

export class BaseAppError extends Error {
    readonly code: ERROR_CODE
    readonly httpCode: number

    constructor(input: { code: ERROR_CODE; httpCode: number; message?: string }) {
        super(input.message ?? input.code)
        this.code = input.code
        this.httpCode = input.httpCode
    }
}
```

`src/shared/errors/app-error.ts`

```ts
// src/shared/errors/app-error.ts

import { ERROR_CODE } from '@/shared/errors/error-codes'
import { BaseAppError, type ErrorField } from '@/shared/errors/base-error'

export class AppError extends BaseAppError {
    readonly fields?: ErrorField[]

    constructor(input: {
        code: ERROR_CODE
        httpCode: number
        message?: string
        fields?: ErrorField[]
    }) {
        super({ code: input.code, httpCode: input.httpCode, message: input.message })
        this.fields = input.fields
    }
}
```

---

## Backend Async Handler

### Goal

Avoid try/catch in every server layer.

Rule:

-   Only the **edge** (route handler adapter) catches and normalizes errors.

### Location

-   `src/shared/http/async-handler.ts`

### File

`src/shared/http/async-handler.ts`

```ts
// src/shared/http/async-handler.ts

import 'server-only'

import { NextResponse } from 'next/server'
import { ZodError } from 'zod'

import { ERROR_CODE } from '@/shared/errors/error-codes'
import { AppError } from '@/shared/errors/app-error'
import { BaseAppError, type ErrorField, type ErrorResponseBody } from '@/shared/errors/base-error'

const buildValidationFields = (error: ZodError): ErrorField[] => {
    return error.issues.map((issue) => ({
        field: issue.path.join('.') || 'form',
        errorCode: issue.message || ERROR_CODE.VALIDATION_ERROR,
    }))
}

const mapErrorToResponse = (error: unknown, requestId: string): ErrorResponseBody => {
    if (error instanceof AppError) {
        return {
            error: {
                code: error.code,
                message: error.message,
                details: error.fields ? { fields: error.fields } : undefined,
                requestId,
            },
            meta: { requestId },
        }
    }

    if (error instanceof BaseAppError) {
        return {
            error: {
                code: error.code,
                message: error.message,
                requestId,
            },
            meta: { requestId },
        }
    }

    if (error instanceof ZodError) {
        return {
            error: {
                code: ERROR_CODE.VALIDATION_ERROR,
                message: 'Validation error',
                details: { fields: buildValidationFields(error) },
                requestId,
            },
            meta: { requestId },
        }
    }

    return {
        error: {
            code: ERROR_CODE.INTERNAL_SERVER_ERROR,
            message: 'Unexpected error',
            requestId,
        },
        meta: { requestId },
    }
}

const mapErrorToHttpCode = (error: unknown): number => {
    if (error instanceof AppError) return error.httpCode
    if (error instanceof BaseAppError) return error.httpCode
    if (error instanceof ZodError) return 400
    return 500
}

export function asyncHandler<T>(fn: () => Promise<T>) {
    return async () => {
        const requestId = crypto.randomUUID()

        try {
            const data = await fn()
            return NextResponse.json({ data, meta: { requestId } }, { status: 200 })
        } catch (error) {
            const body = mapErrorToResponse(error, requestId)
            const status = mapErrorToHttpCode(error)

            return NextResponse.json(body, { status })
        }
    }
}
```

Notes:

-   This handler is intended for **Next.js Route Handlers**.
-   It catches once and returns a stable error shape.
-   It allows errors to bubble from repository → use-case → controller without local try/catch.

---

## Throw Errors Consciously

### Rule

Throw typed errors intentionally.

Allowed:

-   `AppError` for domain validation fields and user-facing issues
-   `BaseAppError` for simpler “code + httpCode” errors

Forbidden:

-   `throw 'something'`
-   throwing raw Prisma/OpenAI/AWS errors without mapping
-   hiding errors via empty catch blocks

Where to throw:

-   Repository:
    -   throw infra errors only after normalizing if needed
    -   never return partial/invalid data
-   Use-case:
    -   throw domain rule violations (`DOMAIN_RULE_VIOLATION`, `CONFLICT`, `FORBIDDEN`)
-   Controller:
    -   throw `VALIDATION_ERROR` only via Zod parsing or explicit field mapping

---

## Mapping Errors to HTTP Responses

### Mapping rules

-   Schema/DTO validation errors → `400` + `VALIDATION_ERROR`
-   Domain rule violations → `422` + `DOMAIN_RULE_VIOLATION`
-   Auth missing/invalid → `401` + `AUTH_REQUIRED`
-   Forbidden action → `403` + `FORBIDDEN`
-   Not found → `404` + `NOT_FOUND`
-   Conflict → `409` + `CONFLICT`
-   Unknown/unhandled → `500` + `INTERNAL_SERVER_ERROR`

Rule:

-   Mapping is centralized (async handler / controller mapping), not duplicated per endpoint.

---

## Frontend Error Handling

Frontend must handle two categories:

1. UI render/runtime errors
2. backend/API errors

---

## ErrorBoundary

### Goal

Catch unexpected rendering errors to avoid blank screens.

Location (recommended):

-   `src/shared/ui/atoms/error-boundary/error-boundary.tsx`

Rules:

-   ErrorBoundary is used at app layout boundaries.
-   ErrorBoundary must not swallow errors silently; show a fallback UI.

### File

`src/shared/ui/atoms/error-boundary/error-boundary.tsx`

```tsx
'use client'

import React from 'react'

type ErrorBoundaryProps = {
    children: React.ReactNode
    fallback: React.ReactNode
}

type ErrorBoundaryState = {
    hasError: boolean
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
    state: ErrorBoundaryState = { hasError: false }

    static getDerivedStateFromError() {
        return { hasError: true }
    }

    componentDidCatch(error: unknown) {
        // Intentionally minimal. If Sentry is enabled, integrate here.
        // Never throw from componentDidCatch.
        void error
    }

    render() {
        if (this.state.hasError) return this.props.fallback
        return this.props.children
    }
}
```

---

## Axios Services Error Normalization

### Goal

Services must normalize backend errors into a stable client-side shape.

Rules:

-   Axios is used to create service functions.
-   RTK Query endpoints use `queryFn` and call service functions.
-   Service layer is responsible for:
    -   extracting backend error response
    -   returning/throwing a normalized error object

Location (recommended):

-   `src/shared/api/client/error-normalizer.ts`

### File

`src/shared/api/client/error-normalizer.ts`

```ts
import type { AxiosError } from 'axios'

import { ERROR_CODE } from '@/shared/errors/error-codes'

export type ClientApiError = {
    code: ERROR_CODE | string
    message: string
    requestId?: string
    fields?: Array<{ field: string; errorCode: string }>
    httpCode?: number
}

export function normalizeAxiosError(error: unknown): ClientApiError {
    const axiosError = error as AxiosError<any>

    const data = axiosError?.response?.data

    // Backend standard shape (preferred)
    const backendError = data?.error

    if (backendError?.code) {
        return {
            code: backendError.code,
            message: backendError.message ?? 'Request failed',
            requestId: backendError.requestId ?? data?.meta?.requestId,
            fields: backendError.details?.fields,
            httpCode: axiosError?.response?.status,
        }
    }

    // Fallback
    return {
        code: ERROR_CODE.INTERNAL_SERVER_ERROR,
        message: 'Request failed',
        httpCode: axiosError?.response?.status,
    }
}
```

Rules:

-   UI components must not parse raw AxiosError.
-   UI reads the normalized error returned by RTK Query hooks.

---

## Checklist

Backend:

-   [ ] Error codes are defined in `src/shared/errors/error-codes.ts` as CAPS enum.
-   [ ] Errors are thrown consciously using `BaseAppError` or `AppError`.
-   [ ] No try/catch is repeated across repository/use-case/controller.
-   [ ] Route handler uses a shared async handler to catch and normalize errors.
-   [ ] Prisma/OpenAI/AWS errors are not leaked to clients.

Frontend:

-   [ ] ErrorBoundary is present at a layout boundary.
-   [ ] Axios services normalize backend errors.
-   [ ] RTK Query endpoints use service functions (UI does not call Axios directly).
