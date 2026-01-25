# Testing Strategy

**Purpose**: Define the testing strategy for this boilerplate with a strict focus on end-to-end (E2E) UI verification. Unit tests are created only when explicitly requested.
**Audience**: Developers and LLMs implementing features and verifying UI behavior.
**Last Updated**: 2026-01-24
**Related Docs**:

-   [Project Architecture](./project-architecture.md)
-   [Folder Structure](./folder-structure.md)
-   [API Guidelines](./api-guidelines.md)
-   [Client vs Server Separation](./client-vs-server.md)
-   [Dependency Injection with Inversify](./dependency-injection-inversify.md)

---

## Table of Contents

-   [Primary Rule](#primary-rule)
-   [Scope](#scope)
-   [Tooling Decision](#tooling-decision)
-   [Directory Layout](#directory-layout)
-   [Prerequisites](#prerequisites)
-   [Install Playwright](#install-playwright)
-   [Project Configuration](#project-configuration)
-   [Scripts and Commands](#scripts-and-commands)
-   [How E2E Tests Are Written](#how-e2e-tests-are-written)
-   [Selectors and Test IDs](#selectors-and-test-ids)
-   [Test Data Strategy](#test-data-strategy)
-   [Authentication in E2E](#authentication-in-e2e)
-   [Network, Mocking, and Stubbing](#network-mocking-and-stubbing)
-   [File Upload and S3 Testing](#file-upload-and-s3-testing)
-   [AI and OpenAI Testing](#ai-and-openai-testing)
-   [E2E Coverage Requirements](#e2e-coverage-requirements)
-   [E2E Test Templates](#e2e-test-templates)
-   [Local Run Workflow](#local-run-workflow)
-   [CI Workflow](#ci-workflow)
-   [Debugging](#debugging)
-   [Flakiness Rules](#flakiness-rules)
-   [Unit Tests Policy](#unit-tests-policy)
-   [Anti-Patterns to Avoid](#anti-patterns-to-avoid)
-   [Definition of Done](#definition-of-done)

---

## Primary Rule

When features are implemented in this repository:

-   **E2E tests are mandatory** to verify the UI behavior.
-   **Unit tests are not created by default.** Unit tests are created **only** when the repository owner explicitly asks.

Rationale:

-   This boilerplate is optimized for shipping MVPs.
-   The most valuable automated check is: **does the UI work end-to-end for a real user flow**.

---

## Scope

This testing strategy covers:

-   E2E tests that run against the application UI.
-   Browser-level verification of flows.
-   Minimal “integration-like” checks via E2E (API + DB through UI).

This testing strategy does not cover by default:

-   Unit tests (only on request).
-   Exhaustive low-level logic tests.

---

## Tooling Decision

### E2E tool

This repo uses **Playwright** for E2E.

Why:

-   stable cross-browser automation
-   strong debugging tooling (trace viewer)
-   first-class fixtures and parallelism

### Unit tool

If unit tests are requested later, choose tooling at that time.

Rules:

-   Do not add Jest/Vitest test suites unless explicitly requested.

---

## Directory Layout

E2E tests live in:

-   `tests/e2e/`

Canonical layout:

```text
tests/
└── e2e/
    ├── specs/
    │   ├── <flow-name>.spec.ts
    │   └── <flow-name>.spec.ts
    ├── fixtures/
    │   ├── auth.storage-state.json
    │   └── test-users.json
    ├── helpers/
    │   ├── env.ts
    │   ├── urls.ts
    │   ├── selectors.ts
    │   └── seed.ts
    ├── pages/                       # optional page objects for large flows
    │   ├── <page>.page.ts
    │   └── <page>.page.ts
    ├── playwright.config.ts
    └── README.md                    # optional runner notes
```

Rules:

-   Specs are grouped by **user flows**, not by implementation slices.
-   Keep `pages/` optional. Use it only when specs become repetitive.

---

## Prerequisites

### System requirements

-   macOS, Linux, or Windows
-   Node.js 18+ installed
-   npm 9+ installed

### App requirements

You must be able to:

-   install dependencies
-   start the Next.js app locally
-   run database migrations

### Environment requirements

You must have a valid `.env` for local dev.

Required environment variables for E2E:

-   `PRISMA_DATABASE_URL`
-   `NEXTAUTH_URL` or equivalent (depending on Better Auth config)
-   any auth secrets required to run the app

[TODO: List the exact auth env vars once Better Auth configuration is finalized.]

---

## Install Playwright

### 1) Install dependencies

Run:

```bash
npm i -D @playwright/test
```

Expected output:

```text
added <N> packages
```

### 2) Install browser binaries

Run:

```bash
npx playwright install --with-deps
```

Expected output:

```text
Downloading browsers...
...
Done
```

---

## Project Configuration

Create a Playwright config at:

-   `tests/e2e/playwright.config.ts`

Complete file:

```ts
import { defineConfig, devices } from '@playwright/test'

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000'

export default defineConfig({
    testDir: './specs',
    timeout: 60_000,
    expect: {
        timeout: 10_000,
    },
    fullyParallel: true,
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 2 : undefined,
    reporter: process.env.CI
        ? [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]]
        : [['list'], ['html', { open: 'on-failure' }]],
    use: {
        baseURL,
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
        video: 'retain-on-failure',
        actionTimeout: 10_000,
        navigationTimeout: 30_000,
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] },
        },
        {
            name: 'firefox',
            use: { ...devices['Desktop Firefox'] },
        },
        {
            name: 'webkit',
            use: { ...devices['Desktop Safari'] },
        },
    ],
    outputDir: 'test-results',
})
```

Rules:

-   Keep E2E config under `tests/e2e/`.
-   Do not configure Edge runtime in a way that breaks Node-based dependencies.

---

## Scripts and Commands

Add scripts to `package.json`.

Complete example snippet:

```json
{
    "scripts": {
        "e2e:install": "playwright install --with-deps",
        "e2e": "playwright test -c tests/e2e/playwright.config.ts",
        "e2e:ui": "playwright test -c tests/e2e/playwright.config.ts --ui",
        "e2e:report": "playwright show-report playwright-report",
        "e2e:debug": "PWDEBUG=1 playwright test -c tests/e2e/playwright.config.ts"
    }
}
```

Expected outputs:

-   `npm run e2e` prints test progress in the terminal.
-   `npm run e2e:ui` opens Playwright UI runner.
-   `npm run e2e:report` opens the HTML report.

---

## How E2E Tests Are Written

E2E tests are written around **user intent**, not around internal implementation.

Rules:

-   Write specs as “Given / When / Then” steps.
-   Validate UI state and outcomes.
-   Prefer visible UI assertions over internal network assertions.

Allowed assertions:

-   element visibility
-   text content
-   navigation / URL changes
-   form submission feedback
-   list/table updates
-   modal open/close behavior

Forbidden assertions (unless unavoidable):

-   direct DB reads from tests
-   internal slice/module imports from `src/`

---

## Selectors and Test IDs

E2E tests must be stable. CSS classes are not stable.

### Rule

-   Use `data-testid` attributes for key interactive and assertable elements.

### Convention

-   Use kebab-case ids.
-   Use prefix by component boundary where helpful.

Examples:

-   `data-testid="auth-login-submit"`
-   `data-testid="project-create-button"`
-   `data-testid="post-scheduler-time-input"`

### Shared selector constants

Create a centralized selector file:

-   `tests/e2e/helpers/selectors.ts`

Complete file:

```ts
export const selectors = {
    auth: {
        emailInput: '[data-testid="auth-email"]',
        passwordInput: '[data-testid="auth-password"]',
        submit: '[data-testid="auth-submit"]',
    },
    navigation: {
        userMenu: '[data-testid="nav-user-menu"]',
    },
} as const
```

Rules:

-   Selectors must be used across specs.
-   Do not use brittle selectors like `:nth-child(...)`.

---

## Test Data Strategy

E2E must be deterministic.

### Recommended approach for MVP

-   Use a dedicated E2E database.
-   Reset DB between test runs.

Rules:

-   E2E runs must not use production data.
-   E2E runs must not depend on existing local data.

### Database reset script

Provide a reset script for E2E:

-   `tests/e2e/helpers/seed.ts`

Complete file:

```ts
import { execSync } from 'node:child_process'

export function resetDatabase() {
    // This assumes Prisma is configured and migrations exist.
    // Adjust commands if your repo uses different scripts.
    execSync('npx prisma migrate reset --force', {
        stdio: 'inherit',
        env: process.env,
    })
}
```

Expected output:

```text
Database reset successful
```

[TODO: Replace `prisma migrate reset` strategy if you prefer seed-only resets for speed.]

---

## Authentication in E2E

E2E flows often require logged-in state.

### Options

1. UI login per spec (simple, slower)
2. Storage state reuse (faster)

This repo recommends:

-   UI login in a dedicated setup step
-   reuse storage state for most specs

### Create auth storage state

Create a setup spec:

-   `tests/e2e/specs/auth.setup.spec.ts`

Complete file:

```ts
import { test as setup, expect } from '@playwright/test'

const storageStatePath = 'tests/e2e/fixtures/auth.storage-state.json'

setup('authenticate and save storage state', async ({ page }) => {
    await page.goto('/login')

    await page.locator('[data-testid="auth-email"]').fill(process.env.E2E_USER_EMAIL ?? '')
    await page.locator('[data-testid="auth-password"]').fill(process.env.E2E_USER_PASSWORD ?? '')
    await page.locator('[data-testid="auth-submit"]').click()

    await expect(page).toHaveURL(/\/app/) // adjust to your post-login route

    await page.context().storageState({ path: storageStatePath })
})
```

Expected output:

-   Setup spec creates `tests/e2e/fixtures/auth.storage-state.json`.

### Use storage state in config

Update `tests/e2e/playwright.config.ts` to add storage state:

```ts
use: {
  baseURL,
  storageState: 'tests/e2e/fixtures/auth.storage-state.json',
  trace: 'on-first-retry',
  screenshot: 'only-on-failure',
  video: 'retain-on-failure'
}
```

Rules:

-   Credentials must come from environment variables.
-   Never hardcode credentials.

---

## Network, Mocking, and Stubbing

E2E aims to test real flows, but some external dependencies must be controlled.

### Internal API calls

-   For app internal APIs, do not mock by default.
-   Prefer real calls to `/api/*`.

### External services

You must mock or stub:

-   OpenAI calls
-   S3 presigned URL generation (if it calls real AWS)
-   payment providers (if present)

### Playwright route mocking

Example mock file:

-   `tests/e2e/helpers/mock-routes.ts`

Complete file:

```ts
import type { Page } from '@playwright/test'

export async function mockOpenAiRoutes(page: Page) {
    await page.route('**/api/**', async (route) => {
        // Keep internal API unmocked by default.
        await route.continue()
    })

    await page.route('**/*openai*', async (route) => {
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
                data: { result: 'mocked' },
                meta: { requestId: 'e2e-mock' },
            }),
        })
    })
}
```

Rules:

-   Do not mock broad patterns that accidentally match internal routes.
-   Prefer precise URLs for mocks.

---

## File Upload and S3 Testing

Uploads should be tested at the UI level.

Rules:

-   Do not upload to real S3 in E2E by default.
-   Prefer mocking presigned URL generation.

Minimal UI check:

-   selecting a file updates UI state
-   upload progress renders
-   success state renders

If you need to test full S3 integration:

-   use a dedicated AWS test account
-   use separate test buckets
-   rotate credentials

[TODO: Define whether E2E uses real AWS or mocked presigned URLs by default.]

---

## AI and OpenAI Testing

AI features must be verifiable via UI without hitting real OpenAI.

Rules:

-   E2E must not depend on live OpenAI model output.
-   E2E should verify:
    -   user submits prompt/input
    -   UI shows loading state
    -   UI renders a deterministic result

Strategy:

-   mock AI endpoints at the boundary (Route Handler or adapter)

[TODO: Document where AI boundary routes live in this repo once created.]

---

## E2E Coverage Requirements

Every implemented feature must have at least one E2E spec that verifies:

-   navigation to the UI entry point
-   performing the primary action
-   verifying the outcome in the UI

### Required coverage categories

For each significant feature flow:

-   happy path
-   validation error path (at least one)
-   authorization error path (when applicable)

### Optional coverage categories

-   edge cases
-   pagination/sorting
-   accessibility checks

---

## E2E Test Templates

This repo uses templates to keep tests consistent.

### Basic flow spec template

File: `tests/e2e/specs/<flow-name>.spec.ts`

```ts
import { test, expect } from '@playwright/test'

test.describe('<flow-name>', () => {
    test('happy path', async ({ page }) => {
        // given
        await page.goto('/<entry-route>')

        // when
        await page.locator('[data-testid="<action>"]').click()

        // then
        await expect(page.locator('[data-testid="<result>"]')).toBeVisible()
    })

    test('validation error', async ({ page }) => {
        await page.goto('/<entry-route>')

        await page.locator('[data-testid="<submit>"]').click()

        await expect(page.locator('[data-testid="<error>"]')).toBeVisible()
    })
})
```

### List-create-verify template

File: `tests/e2e/specs/<resource-flow>.spec.ts`

```ts
import { test, expect } from '@playwright/test'

test.describe('<resource-flow>', () => {
    test('create and verify in list', async ({ page }) => {
        await page.goto('/<list-route>')

        await page.locator('[data-testid="<create-button>"]').click()

        await page.locator('[data-testid="<field-1>"]').fill('value')
        await page.locator('[data-testid="<submit>"]').click()

        await expect(page.locator('[data-testid="<toast-success>"]')).toBeVisible()
        await expect(page.locator('[data-testid="<list-item>"]')).toContainText('value')
    })
})
```

---

## Local Run Workflow

Recommended local workflow when implementing a feature:

1. Start the app in one terminal:

```bash
npm run dev
```

Expected output:

```text
ready - started server on 0.0.0.0:3000
```

2. Run E2E in another terminal:

```bash
npm run e2e
```

3. If a test fails, open report:

```bash
npm run e2e:report
```

Rules:

-   Prefer running the single spec during development:

```bash
npx playwright test -c tests/e2e/playwright.config.ts tests/e2e/specs/<flow-name>.spec.ts
```

Expected output:

```text
Running 1 test using 1 worker
...
1 passed
```

---

## CI Workflow

CI must run E2E.

### Minimal CI steps

1. Install deps
2. Install browsers
3. Build app
4. Start app
5. Run E2E

Example script (conceptual; adapt to your CI provider):

```bash
npm ci
npm run e2e:install
npm run build
npm run start &
E2E_BASE_URL=http://localhost:3000 npm run e2e
```

Expected output:

```text
... build completed
... server started
... e2e passed
```

Rules:

-   Always upload Playwright report on CI failures.
-   Keep retries enabled on CI only.

[TODO: Add the repo’s real CI provider configuration file path once it exists.]

---

## Debugging

### Playwright UI

Run:

```bash
npm run e2e:ui
```

### Debug mode

Run:

```bash
npm run e2e:debug
```

Expected behavior:

-   browser pauses
-   Playwright inspector opens

### Trace viewer

If a test fails and trace is saved, open report:

```bash
npm run e2e:report
```

Rules:

-   Always enable trace on first retry.
-   Use trace to diagnose timing and selectors.

---

## Flakiness Rules

Flaky tests are treated as failures.

Rules:

-   Do not use arbitrary `waitForTimeout`.
-   Use `expect(...).toBeVisible()` and other built-in waits.
-   Stabilize selectors with `data-testid`.
-   If network requests are slow, assert on UI loading states.

Allowed waiting patterns:

-   `await page.waitForURL(...)`
-   `await expect(locator).toHaveText(...)`
-   `await expect(locator).toBeVisible()`

Forbidden waiting patterns:

-   `await page.waitForTimeout(1000)`

---

## Unit Tests Policy

Unit tests are **opt-in**.

Rules:

-   Do not create unit tests unless explicitly requested.
-   Do not introduce Jest/Vitest configuration unless explicitly requested.
-   If a PR request explicitly asks for unit tests, create a dedicated doc for the chosen unit test tool.

---

## Anti-Patterns to Avoid

-   Writing E2E tests that import `src/` modules.
-   Using brittle selectors (`:nth-child`, long CSS chains).
-   Depending on real external services (OpenAI, AWS) for deterministic tests.
-   Skipping E2E because “it works locally”.
-   Adding unit test suites without being asked.

---

## Definition of Done

A feature is considered complete when:

-   [ ] UI is implemented and reachable.
-   [ ] At least one E2E spec verifies the primary flow.
-   [ ] E2E spec uses stable `data-testid` selectors.
-   [ ] E2E spec is deterministic (no real OpenAI/AWS calls).
-   [ ] E2E passes locally and in CI.
-   [ ] No unit tests were added unless explicitly requested.
