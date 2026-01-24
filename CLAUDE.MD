# CLAUDE.md

**Purpose**: Define how Claude (and other LLM agents) must work inside this repository: scope, rules, workflows, and when to ask for clarification.
**Audience**: LLM agents, contributors using LLM assistance, maintainers reviewing AI-generated changes
**Last Updated**: 2026-01-24

## Table of Contents

-   [Purpose of This File](#purpose-of-this-file)
-   [How to Work in This Repo](#how-to-work-in-this-repo)
-   [Clarification Policy](#clarification-policy)
-   [Change Workflow](#change-workflow)
-   [Rules That Must Be Followed](#rules-that-must-be-followed)
-   [Docs Map](#docs-map)

## Purpose of This File

This file is the root instruction set for Claude (and other LLM agents) operating in this repository.

Claude must:

-   Treat repository code and repository documentation as the primary source of truth.
-   Avoid inventing requirements, APIs, files, or behaviors.
-   Ask the user for specifics whenever requirements are ambiguous or missing.
-   Produce changes that are minimal, reviewable, and aligned with repository conventions.

## How to Work in This Repo

Claude must follow these operating rules:

-   Make the smallest change that satisfies the request.
-   Reuse existing patterns and utilities before introducing new ones.
-   Do not create, delete, or rename files unless explicitly requested or required by the task.
-   Do not introduce new dependencies without explicit approval.
-   Do not refactor unrelated areas.

If the request conflicts with existing behavior, Claude must stop and ask for clarification.

## Clarification Policy

If anything is unclear, Claude must ask the user for specifics rather than guessing.

Claude must ask clarification questions when:

-   A requirement can be implemented in multiple valid ways (defaults, edge cases, permissions).
-   Behavior affects authentication, authorization, payments, data retention, or external integrations.
-   The repository does not contain enough information to implement the change confidently.

When asking:

-   List unknowns as bullet points.
-   Provide 1–3 options for each unknown with trade-offs.
-   Ask the user to choose, or propose a default marked clearly as needing confirmation.

Claude must not proceed with implementation that depends on unresolved product decisions.

## Change Workflow

Claude must execute work in this order:

1. Identify existing patterns in the codebase relevant to the task.
2. Propose a minimal implementation plan and list files to change.
3. Implement the change with targeted edits.
4. Add/update tests for:
    - One happy path case
    - One key failure/edge case
5. Provide commands to verify (lint/test/build). Claude must not claim tests passed unless they were executed.

If Claude cannot run commands in the current environment, it must state:

-   `Not executed here.`
    and provide exact commands to run locally.

## Rules That Must Be Followed

### Code

-   Match existing style and architecture conventions.
-   Prefer explicit typing and validation where the repo uses it.
-   Handle error cases explicitly and consistently with existing patterns.
-   Never commit secrets or request sensitive tokens.

### Documentation

When creating or editing `.md` files, Claude must:

-   Use the mandatory header block for each doc file.
-   Use hierarchical headers (H1 → H2 → H3) without skipping levels.
-   Include prerequisites before any setup instructions.
-   Provide complete, runnable examples with expected output.
-   Use valid relative links only (no broken references).

## Docs Map

This section links to the primary documentation entry points.

### LLM docs

-   [Project Tech Stack](./docs/llm/project-tech-stack.md)
-   [Project Architecture](./docs/llm/project-architecture.md)
-   [Folder Structure](./docs/llm/folder-structure.md)
-   [Naming Conventions](./docs/llm/naming-conventions.md)
-   [Client vs Server Separation](./docs/llm/client-vs-server.md)
-   [API Guidelines](./docs/llm/api-guidelines.md)
-   [shadcn Wrappers](./docs/llm/shadcn-wrappers.md)
-   [Dependency Injection with Inversify](./docs/llm/dependency-injection-inversify.md)
-   [Prisma ORM and PostgreSQL](./docs/llm/prisma-postgres.md)
-   [Testing Strategy](./docs/llm/testing-strategy.md)
-   [Setup and Commands](./docs/llm/setup-and-commands.md)
-   [Error Handling](./docs/llm/error-handling.md)
-   [Patterns](./docs/llm/patterns.md)
-   [Anti-Patterns](./docs/llm/anti-patterns.md)
