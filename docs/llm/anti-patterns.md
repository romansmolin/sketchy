# Anti-Patterns

**Purpose**: List common anti-patterns that must be avoided in this boilerplate (frontend and backend), with a focus on backend architecture, database, and API mistakes.
**Audience**: Developers and LLMs implementing features in this repo.
**Last Updated**: 2026-01-24
**Related Docs**:

-   [Patterns](./patterns.md)
-   [Project Architecture](./project-architecture.md)
-   [API Guidelines](./api-guidelines.md)
-   [Prisma ORM and PostgreSQL](./prisma-postgres.md)
-   [Dependency Injection with Inversify](./dependency-injection-inversify.md)
-   [Testing Strategy](./testing-strategy.md)

---

## Table of Contents

-   [How to Use This Document](#how-to-use-this-document)
-   [Backend Anti-Patterns](#backend-anti-patterns)
    -   [Architectural and Design Anti-Patterns](#architectural-and-design-anti-patterns)
    -   [Database Anti-Patterns](#database-anti-patterns)
    -   [API and General Coding Anti-Patterns](#api-and-general-coding-anti-patterns)
-   [Frontend Anti-Patterns](#frontend-anti-patterns)
-   [Definition of Done](#definition-of-done)

---

## How to Use This Document

Rules:

-   If you recognize one of these anti-patterns in new code, refactor before merging.
-   If an LLM proposes one of these anti-patterns, reject the approach and follow [Patterns](./patterns.md).

---

## Backend Anti-Patterns

The backend architecture in this repo must remain:

-   route handler (thin adapter)
-   controller (boundary parse + mapping)
-   use-case (business rules)
-   repository (Prisma persistence)
-   adapter (external services)

Violations of this separation are anti-patterns.

---

## Architectural and Design Anti-Patterns

### The God Object / The Blob

A single component with excessive responsibilities, violating the Single Responsibility Principle.

Examples in this repo:

-   a controller that contains business rules, persistence, and third-party calls
-   a “service” that handles validation, authorization, DB queries, and response mapping

### Big Ball of Mud

A system lacking clear architecture and with tangled dependencies.

Examples in this repo:

-   route handlers importing repositories directly and calling Prisma
-   features/entities/shared modules importing each other without boundaries

### Functional Decomposition (in OOP)

Writing procedural code in an object-oriented language without utilizing OOP benefits.

Examples in this repo:

-   large functions with many unrelated steps and flags
-   “utility” modules that become the real application layer

### Overengineering Solutions / Gas Factory

Adding unnecessary complexity to simple problems.

Examples in this repo:

-   creating multiple abstraction layers with no current use case
-   adding orchestration frameworks when a single use-case is enough

### Golden Hammer

Using one familiar technology for all problems, even when unsuitable.

Examples in this repo:

-   forcing DI container resolution everywhere instead of resolving only at edges
-   using one storage mechanism for all problems without modeling requirements

### Spaghetti Code / Lava Flow

Poorly structured code that is difficult to understand and modify.

Examples in this repo:

-   deeply nested conditional logic inside route handlers
-   “temporary” code paths that never get removed

---

## Database Anti-Patterns

### Ignoring Database Indexing

Failing to add indexes, leading to slow query performance.

Rules:

-   add indexes for frequently filtered or joined columns
-   verify query patterns before choosing indexes

### One Giant Table for Everything

Storing all data in a single table instead of using a normalized schema.

Rules:

-   model entities and relationships explicitly
-   avoid unbounded JSON blobs as the primary storage strategy

### Using the Database as a Queue

Using a database table as a message queue, causing performance issues.

Rules:

-   use a real job queue for background tasks
-   DB tables can store job records, but must not replace a queue system

### No Connection Pooling

Creating a new database connection for each request, leading to performance bottlenecks.

Rules:

-   use a shared Prisma client instance
-   do not instantiate Prisma client per request

### Hardcoding Business Logic in Stored Procedures

Placing core logic in database-specific procedures, creating portability issues.

Rules:

-   keep business rules in use-cases
-   keep persistence mechanics in repositories

---

## API and General Coding Anti-Patterns

### Inconsistent APIs

Lack of consistent conventions for API endpoints.

Rules:

-   follow [API Guidelines](./api-guidelines.md)
-   keep response envelope stable (`data|error|meta`)

### Poor Error Handling

Neglecting proper exception handling and providing vague error messages.

Rules:

-   normalize errors to one error model
-   do not leak raw ORM/SDK errors
-   include `requestId` in error response

### Copy-Paste Programming

Reusing code by copying and pasting instead of creating reusable components.

Rules:

-   extract shared behavior into use-cases, helpers, or wrappers
-   avoid duplicating endpoint logic

### Over-fetching or Under-fetching

API endpoints returning too much or too little data, affecting network performance.

Rules:

-   return only what the UI needs
-   shape and whitelist fields in repositories/controllers

### Ignoring Caching

Failing to implement caching for frequently accessed data, increasing load on services.

Rules:

-   use RTK Query caching + invalidation for client requests
-   add server caching only when correctness is clear

### Magic Numbers

Using hard-coded numeric values without explanation, reducing readability.

Rules:

-   name constants
-   define constraints in one place (DTO schemas or config)

---

## Frontend Anti-Patterns

These are forbidden in UI code:

-   calling Axios directly in UI components
-   importing server-only modules into client components
-   entities importing features
-   spreading cross-slice deep imports instead of using slice `index.ts`
-   skipping E2E UI verification for a feature

---

## Definition of Done

A change is not complete if it introduces any anti-pattern listed here.

Minimum checks:

-   [ ] Backend keeps adapter/controller/use-case/repository separation.
-   [ ] Prisma queries exist only in repositories.
-   [ ] API contracts and error shapes are consistent.
-   [ ] UI does not call Axios directly.
-   [ ] E2E tests verify the UI for the implemented flow.
