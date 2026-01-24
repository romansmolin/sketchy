# API Guidelines

**Purpose**: Define mandatory rules for designing, implementing, validating, documenting, and consuming APIs in this boilerplate.
**Audience**: Developers and LLMs implementing Route Handlers, Server Actions, client services, and RTK Query endpoints.
**Last Updated**: 2026-01-24
**Related Docs**:

-   [Project Architecture](./project-architecture.md)
-   [Project Tech Stack](./project-tech-stack.md)
-   [Folder Structure](./folder-structure.md)
-   [Naming Conventions](./naming-conventions.md)
-   [Client vs Server Separation](./client-vs-server.md)

---

## Table of Contents

-   [Scope](#scope)
-   [Prerequisites](#prerequisites)
-   [Core Principles](#core-principles)
-   [API Surface Types](#api-surface-types)
-   [Canonical Locations](#canonical-locations)
-   [Routing Rules](#routing-rules)
-   [Naming and URL Conventions](#naming-and-url-conventions)
-   [HTTP Methods and Semantics](#http-methods-and-semantics)
-   [Request and Response Conventions](#request-and-response-conventions)
-   [Error Model](#error-model)
-   [Validation Rules](#validation-rules)
-   [Authentication and Authorization](#authentication-and-authorization)
-   [Pagination, Filtering, Sorting](#pagination-filtering-sorting)
-   [Idempotency and Concurrency](#idempotency-and-concurrency)
-   [Caching and Performance](#caching-and-performance)
-   [Observability](#observability)
-   [Rate Limits](#rate-limits)
-   [File Upload APIs](#file-upload-apis)
-   [AI APIs](#ai-apis)
-   [Versioning and Deprecation](#versioning-and-deprecation)
-   [Client Consumption Rules](#client-consumption-rules)
-   [Security Checklist](#security-checklist)
-   [Patterns to Follow](#patterns-to-follow)
-   [Anti-Patterns to Avoid](#anti-patterns-to-avoid)
-   [Implementation Checklist](#implementation-checklist)
-   [Documentation Checklist](#documentation-checklist)

---

## Scope

This document defines API rules for:

-   Next.js Route Handlers under `src/app/api/**`.
-   Server Actions under `src/app/actions/**` (optional).
-   Controller/use-case/repository flow under `src/entities/*/api/server/**`.
-   Client HTTP service functions (Axios) under `*/api/client/services/**`.
-   RTK Query endpoints under `*/api/client/endpoints.ts`.

This document does not define:

-   Database schema rules (see [Project Tech Stack](./project-tech-stack.md)).
-   UI rendering rules (see [Project Architecture](./project-architecture.md)).

---

## Prerequisites

Before implementing or changing APIs:

-   You must understand the repo boundaries and import rules.
    -   See [Client vs Server Separation](./client-vs-server.md).
-   You must understand the server-side flow.
    -   See [Project Architecture](./project-architecture.md#server-side-flow).
-   You must follow naming rules for files and folders.
    -   See [Naming Conventions](./naming-conventions.md).

---

## Core Principles

-   **Thin adapters**: Route Handlers and Server Actions are adapters only.
-   **Validation at boundaries**: All inputs are validated using Zod DTOs.
-   **Stable contracts**: DTOs are the canonical API contract.
-   **Deterministic errors**: All errors must be normalized to one error shape.
-   **Separation of concerns**:
    -   HTTP details live in route handlers/controllers.
    -   Business rules live in use-cases.
    -   Persistence lives in repositories.
-   **Client consistency**: Client must use RTK Query + Axios service functions (no direct Axios in UI).

---

## API Surface Types

This boilerplate supports these “API surface” types.

### 1) Internal HTTP API

-   Implemented via Next.js Route Handlers.
-   Path: `/api/*`.

Use for:

-   Client-side operations from UI.
-   External integrations calling your app.

### 2) Server Actions (optional)

-   Implemented via Next.js Server Actions.

Use for:

-   Server-only form submissions where a client fetch layer is not needed.

Rules:

-   Server Actions must still validate input.
-   Server Actions must still delegate to use-cases.

### 3) Server-to-server calls

-   Implemented via adapters.

Use for:

-   Calling OpenAI, S3, payment providers, webhooks.

Rules:

-   Must be server-only.

---

## Canonical Locations

### Route Handlers (HTTP adapters)

-   `src/app/api/<resource>/route.ts`
-   `src/app/api/<resource>/[id]/route.ts`

### Server Actions (optional adapters)

-   `src/app/actions/<domain>.actions.ts`

### Server modules (clean flow)

-   `src/entities/<entity>/api/server/contracts/`
-   `src/entities/<entity>/api/server/controller/`
-   `src/entities/<entity>/api/server/use-cases/`
-   `src/entities/<entity>/api/server/interfaces/`
-   `src/entities/<entity>/api/server/repositories/`
-   `src/entities/<entity>/api/server/adapters/`

### Client consumption

-   Axios services: `*/api/client/services/`
-   RTK Query endpoints: `*/api/client/endpoints.ts`

---

## Routing Rules

### Route Handler responsibilities

A Route Handler must:

-   Parse request metadata (method, headers, params).
-   Delegate to a controller.
-   Return response using normalized response and error shapes.

A Route Handler must not:

-   Contain business logic.
-   Contain Prisma queries.
-   Call external SDKs directly (OpenAI/S3).

### One resource per route folder

-   Each resource folder under `src/app/api/` must represent a single resource concept.
-   Nested resources are allowed only when they are true subresources.

Examples (conceptual):

-   `/api/<resource>`
-   `/api/<resource>/:id`
-   `/api/<resource>/:id/<subresource>`

Rules:

-   Avoid deeply nested trees.
-   Prefer query parameters for filtering rather than deeply nested routes.

---

## Naming and URL Conventions

### Path format

-   Use plural nouns for resource paths.
-   Use kebab-case for path segments.

Examples (format only):

-   `/api/<resources>`
-   `/api/<resources>/:id`

### ID format

-   IDs must be opaque and treated as strings.

Rules:

-   Clients must not infer meaning from IDs.
-   Do not use IDs as ordering or pagination primitives.

### Query parameter format

-   Use kebab-case for query parameter names.
-   Use explicit parameter names (avoid abbreviations).

Examples (format only):

-   `?page=<number>`
-   `?page-size=<number>`
-   `?sort=<field>`
-   `?order=asc|desc`

---

## HTTP Methods and Semantics

### Method mapping

-   `GET`:
    -   Read resource(s)
    -   Must not mutate state
-   `POST`:
    -   Create resource or trigger non-idempotent action
-   `PUT`:
    -   Replace full resource state (rare)
-   `PATCH`:
    -   Partial update (preferred over PUT)
-   `DELETE`:
    -   Remove resource

Rules:

-   Avoid action-named endpoints (`/api/do-thing`).
-   Prefer modeling actions as resources when possible.

### Status codes

-   `200 OK`: successful read/update
-   `201 Created`: successful create
-   `204 No Content`: successful delete or mutation without payload
-   `400 Bad Request`: invalid request shape (failed validation)
-   `401 Unauthorized`: missing/invalid auth
-   `403 Forbidden`: auth ok but not allowed
-   `404 Not Found`: resource missing
-   `409 Conflict`: concurrency / uniqueness conflict
-   `422 Unprocessable Entity`: domain rule violation (validated input but unacceptable)
-   `429 Too Many Requests`: rate limited
-   `500 Internal Server Error`: unexpected

Rules:

-   Choose **one** rule for domain validation errors:
    -   either `422` for domain rule violations
    -   or use `400` consistently

This repo recommends:

-   `400` for schema/DTO validation errors
-   `422` for domain rule violations

---

## Request and Response Conventions

### Content types

-   Default: `application/json`.

Rules:

-   Do not accept multiple content types without explicit reason.

### Request shapes

-   `GET` requests:
    -   use query parameters
    -   must not require a JSON body
-   `POST/PATCH/PUT` requests:
    -   use JSON body

Rules:

-   Keep payloads minimal.
-   Avoid nesting unless necessary.

### Response shapes

Use a stable, predictable shape.

This repo standardizes on an envelope:

-   `data`: success payload
-   `error`: error payload (only on failure)
-   `meta`: optional metadata

Rules:

-   Never return both `data` and `error` in the same response.
-   Always include `meta.requestId`.

### Metadata

`meta` may include:

-   `requestId`: unique id for observability
-   `pagination`: pagination info

Rules:

-   `meta` must not include secrets.

---

## Error Model

All API errors must be normalized.

### Canonical error shape

-   `code`: stable machine-readable code
-   `message`: human-readable message
-   `details`: optional structured details
-   `requestId`: request id for correlation

Rules:

-   `code` must be stable across versions.
-   `message` must not reveal secrets.
-   `details` must not reveal secrets.

### Error code naming

-   Use `SCREAMING_SNAKE_CASE`.
-   Prefix by domain when useful.

Examples (format only):

-   `VALIDATION_ERROR`
-   `AUTH_REQUIRED`
-   `FORBIDDEN`
-   `NOT_FOUND`
-   `CONFLICT`
-   `<DOMAIN>_<REASON>`

### Error mapping

Map errors to status codes consistently.

Rules:

-   Controllers are responsible for mapping domain errors to HTTP.
-   Route handlers must not contain custom mapping per endpoint.

---

## Validation Rules

Validation is mandatory at the boundary.

### What must be validated

-   Request body (JSON)
-   Query parameters
-   Route parameters
-   Headers when required (auth, idempotency key)

### Where validation lives

-   DTO schemas in `contracts/` folders.
-   Parsing happens in controllers.

Rules:

-   Do not validate inside repositories.
-   Use-cases may still enforce domain invariants even after DTO validation.

### Validation error payload

When validation fails:

-   return status `400`
-   return `error.code = VALIDATION_ERROR`
-   include a structured list of invalid fields in `error.details`

Rules:

-   Never leak raw Zod error objects.
-   Normalize to a stable format.

---

## Authentication and Authorization

### Authentication

Authentication must be checked on the server for any protected endpoint.

Rules:

-   Do not rely on client checks.
-   Route handlers must authenticate before invoking business logic.

### Authorization

Authorization must be checked in the use-case (or controller if strictly request-scoped).

Rules:

-   “Can user do this?” must not live in UI.
-   “Can user do this?” must not live in repositories.

### Session propagation

Client requests must carry session credentials according to Better Auth configuration.

[TODO: Document the exact auth transport used by this repo (cookies/headers) once finalized.]

---

## Pagination, Filtering, Sorting

### Pagination

This repo recommends offset pagination for MVP.

Parameters (format only):

-   `page`: 1-based integer
-   `page-size`: integer

Response metadata:

-   `meta.pagination.page`
-   `meta.pagination.pageSize`
-   `meta.pagination.total`

Rules:

-   Default page size must be defined and enforced.
-   Maximum page size must be enforced.

[TODO: Define default and max page sizes for this repo.]

### Filtering

Rules:

-   Prefer explicit filter parameters.
-   Do not overload one parameter with multiple meanings.

### Sorting

Rules:

-   Sorting fields must be whitelisted.
-   Sorting direction must be explicit (`asc` or `desc`).

---

## Idempotency and Concurrency

### Idempotency

Some `POST` endpoints must be idempotent.

Rules:

-   If an operation is user-triggered and can be retried safely, support an idempotency key.
-   The idempotency key must be provided via a header.

[TODO: Decide on the idempotency header name for this repo (e.g., `Idempotency-Key`).]

### Concurrency

If resources are updated concurrently:

-   Use optimistic concurrency.

Options:

-   `updatedAt` comparison
-   version field
-   ETag

Rules:

-   Choose one strategy and apply consistently.

[TODO: Define the concurrency strategy used by this repo.]

---

## Caching and Performance

### Client caching

-   Use RTK Query cache and tag invalidation.

### Server caching

Rules:

-   Do not add caching headers unless you understand correctness.
-   For authenticated endpoints, default to no caching unless explicitly safe.

### Payload size

Rules:

-   Avoid returning large nested objects by default.
-   Prefer explicit includes/expansions if needed.

---

## Observability

### Request ID

Every request must produce a `requestId`.

Rules:

-   `requestId` must be included in API responses under `meta.requestId`.
-   Errors must include `requestId`.

[TODO: Define how requestId is generated (middleware or per-handler helper).]

### Logging

Rules:

-   Do not log secrets.
-   Log normalized error codes.

### Sentry

Rules:

-   Unexpected errors must be captured.
-   Expected domain errors must not spam Sentry.

---

## Rate Limits

Rate limiting is recommended for public endpoints.

Rules:

-   Rate limit must be enforced server-side.
-   Rate limit policy must be documented per endpoint group.

[TODO: Decide rate limiting strategy/library for this repo.]

---

## File Upload APIs

Uploads must use S3 presigned URLs.

Rules:

-   Client uploads directly to S3 using a presigned URL.
-   Server validates:
    -   file size
    -   content type
    -   ownership/authorization
-   Server stores metadata in the database.

Forbidden:

-   Proxying large file uploads through the Next.js server runtime for MVP.

---

## AI APIs

AI endpoints must be server-only and must not leak secrets.

Rules:

-   Input must be validated with DTO schemas.
-   Output must be validated or normalized into a stable response shape.
-   Streaming is optional but must use a stable transport.

Security rules:

-   Never send private keys to the client.
-   Never store raw prompts/responses unless explicitly required and documented.

[TODO: Document policy for storing prompts, user inputs, and model outputs.]

---

## Versioning and Deprecation

For MVP, versioning can be deferred.

When versioning is introduced:

-   Prefer path versioning: `/api/v1/...`.

Deprecation rules:

-   Deprecations must be documented.
-   Breaking changes must bump version.

---

## Client Consumption Rules

Client access must follow the repo standard:

-   Axios services implement request logic.
-   RTK Query endpoints use `queryFn` and call services.
-   UI uses RTK Query hooks.

Rules:

-   UI must not call Axios directly.
-   Axios services must return `data`.
-   Errors must be normalized once.
-   Query cancellation must be supported.

---

## Security Checklist

Before exposing an endpoint:

-   [ ] Auth required is enforced server-side.
-   [ ] Authorization is enforced server-side.
-   [ ] Input is validated (body, query, params).
-   [ ] No secrets are returned.
-   [ ] No sensitive fields are returned by default.
-   [ ] Rate limiting considered (public endpoints).
-   [ ] Request ID is present.
-   [ ] Error messages do not leak internals.

---

## Patterns to Follow

-   Thin route handler → controller → use-case → repository.
-   DTOs as contract and boundary validation.
-   Stable response envelope and error model.
-   RTK Query `queryFn` calling Axios service functions.
-   Centralized error normalization.

---

## Anti-Patterns to Avoid

-   Business logic inside route handlers.
-   Prisma queries outside repositories.
-   Returning raw ORM objects without shaping/whitelisting.
-   Endpoint-specific custom error shapes.
-   Axios calls directly from UI.
-   Unvalidated query params or route params.

---

## Implementation Checklist

When adding a new endpoint:

-   [ ] Route handler exists under `src/app/api/**`.
-   [ ] DTO schema exists under the correct `contracts/` folder.
-   [ ] Controller parses DTO and normalizes errors.
-   [ ] Use-case owns business logic.
-   [ ] Interfaces define dependencies.
-   [ ] Repository implements persistence.
-   [ ] Adapters implement external integrations.
-   [ ] DI bindings are wired.
-   [ ] Response envelope uses `data|error|meta`.
-   [ ] Error codes are stable.

---

## Documentation Checklist

For every endpoint group:

-   [ ] Document auth requirements.
-   [ ] Document request shape and constraints.
-   [ ] Document response shape.
-   [ ] Document error codes.
-   [ ] Document pagination/filtering/sorting when applicable.
-   [ ] Document rate limits when applicable.

---

## Endpoint Documentation Template

Use this template when documenting endpoints in a dedicated API document.

### Endpoint

-   Path: `/api/<resource>`
-   Method: `<METHOD>`
-   Auth: required | optional

### Request

-   Route params:
    -   `<param>`: type, constraints
-   Query params:
    -   `<param>`: type, constraints
-   Body:
    -   `<field>`: type, constraints

### Response

-   Success:
    -   Status: `<STATUS>`
    -   `data`: shape
    -   `meta`: requestId (+ pagination if used)
-   Errors:
    -   `VALIDATION_ERROR` (400)
    -   `AUTH_REQUIRED` (401)
    -   `FORBIDDEN` (403)
    -   `NOT_FOUND` (404)
    -   `CONFLICT` (409)
    -   `DOMAIN_RULE_VIOLATION` (422)

---

[TODO: If this repo requires a dedicated `API.md` describing actual endpoints, create it and link it from here.]
