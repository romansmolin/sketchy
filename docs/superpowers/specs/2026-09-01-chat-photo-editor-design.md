# Chat Photo Editor — Stage 1 Design

**Purpose**: Design spec for the conversational photo-editing workspace (Stage 1 MVP): a user uploads a photo and edits it through chat prompts, with a non-destructive version history and credit billing.
**Audience**: Developers and LLM agents implementing the feature; maintainers reviewing it.
**Last Updated**: 2026-09-01
**Related Docs**:

-   [Project Architecture](../../llm/project-architecture.md)
-   [Prisma ORM and PostgreSQL](../../llm/prisma-postgres.md)
-   [Dependency Injection with Inversify](../../llm/dependency-injection-inversify.md)
-   [Testing Strategy](../../llm/testing-strategy.md)

## Table of Contents

-   [Context and Goals](#context-and-goals)
-   [Decisions Already Made](#decisions-already-made)
-   [Out of Scope (Stage 1)](#out-of-scope-stage-1)
-   [Data Model](#data-model)
-   [Storage Layout](#storage-layout)
-   [Image Edit Provider Layer](#image-edit-provider-layer)
-   [API and Use Cases](#api-and-use-cases)
-   [Credits Flow](#credits-flow)
-   [UI](#ui)
-   [Validation and Errors](#validation-and-errors)
-   [Testing](#testing)
-   [Migration Procedure](#migration-procedure)
-   [Known Limitations](#known-limitations)

## Context and Goals

The product pivots from fixed-style image transforms (`/generate-image`, 12 preset styles) to a conversational editor: upload a photo, describe changes in chat ("remove the person in the background", "make it beige instead"), each successful prompt produces a new image version. The workflow is upload → ask → edit → ask again, with every step restorable.

Stage 1 builds the editor as a new vertical slice alongside the existing style flow (Approach A). The style page keeps working untouched; its retirement is Stage 2.

Reused infrastructure: better-auth sessions, credits/wallet/purchase (1 credit = EUR 0.02, packs EUR 10/30/50), S3 storage, Gemini image editing (`gemini-2.5-flash-image` with the existing retry/finish-reason handling), Playwright e2e with the seeded `test@example.com` user.

## Decisions Already Made

These were settled with the product owner before this design; do not re-open them during implementation.

-   Evolution of this repo, not a new app.
-   Keep the existing credit economy. One chat edit costs **10 credits** (EUR 0.20). The spec-document's EUR 5/19/49 packages are rejected — the client explicitly requested the current EUR 10/30/50 packs.
-   The 12 catalog styles become suggested prompt chips inside the chat. `/generate-image` survives until Stage 2.
-   Dark premium theme applies **only** to the editor route group. The rest of the app is untouched.
-   Credits are deducted only after a successful generation (no deduct-then-refund; failure charges nothing). The backend is the sole source of truth for balances.
-   Undo/Redo is navigation over the version chain (undo selects the parent version), not a separate stack.
-   Masks, quality tiers, async job queue: Stage 3. No stub UI in Stage 1.

## Out of Scope (Stage 1)

-   Mask/selective editing (no "Select area" button at all).
-   Quality tiers — every edit is one flat 10-credit operation.
-   Async generation queue — the edit request is a synchronous HTTP call (~5–15 s) like the existing style flow.
-   Landing page redesign, retiring `/generate-image`, moving styles out of the old page.
-   Mobile polish beyond basic responsiveness (desktop-first).
-   Stripe — payments already run through the secure-processor integration.

## Data Model

Additive Prisma changes only. Existing tables are not modified except one nullable column on `credit_transaction`.

```prisma
model edit_project {
  id        String   @id @default(cuid())
  userId    String
  name      String   // defaults from the uploaded filename
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  user     user           @relation(fields: [userId], references: [id], onDelete: Cascade)
  versions edit_version[]

  @@index([userId, updatedAt(sort: Desc)])
  @@map("edit_project")
}

model edit_version {
  id              String           @id @default(cuid())
  projectId       String
  parentVersionId String?          // null = the original upload
  prompt          String?          // null on the original
  status          GenerationStatus // reused enum: processing | completed | failed
  imageUrl        String?
  errorMessage    String?
  costCredits     Int              @default(0) // 0 original, 10 per edit
  createdAt       DateTime         @default(now())

  project           edit_project        @relation(fields: [projectId], references: [id], onDelete: Cascade)
  parent            edit_version?       @relation("VersionChain", fields: [parentVersionId], references: [id], onDelete: SetNull)
  children          edit_version[]      @relation("VersionChain")
  creditTransaction credit_transaction?

  @@index([projectId, createdAt])
  @@map("edit_version")
}
```

`credit_transaction` gains `editVersionId String? @unique` with a `SetNull` relation to `edit_version`, mirroring the existing `generationId` pattern: deleting a version or project keeps the credit history intact.

`user` gains the `editProjects edit_project[]` back-relation.

Key invariant: **the original upload is the root version** (`parentVersionId: null`, `prompt: null`, `status: completed`, `costCredits: 0`, `imageUrl` set at creation). The chain "Original → Edit 1 → Edit 2" is simply the version list; the project stores no separate `originalImage`.

## Storage Layout

S3 keys: `projects/<userId>/<projectId>/<versionId>.<ext>` (`.png` or `.jpeg`).

`LocalStorage` (the existing S3 wrapper) gains:

-   `saveProjectImage(userId, projectId, versionId, buffer, extension): Promise<string>` — returns the public URL.
-   `deleteObjectByUrl(url): Promise<void>` — parses the key from the public bucket URL. Project deletion iterates the project's versions from the DB and deletes each `imageUrl`.

## Image Edit Provider Layer

The frontend talks only to our backend. Provider API keys never reach the browser.

```ts
// src/entities/edit-project/api/server/interfaces/image-edit-provider.interface.ts
export interface ImageEditInput {
    imageBuffer: Buffer
    mimeType: string
    prompt: string
}

export interface ImageEditResult {
    buffer: Buffer
    mimeType: string
}

export interface IImageEditProvider {
    editImage(input: ImageEditInput): Promise<ImageEditResult>
}
```

`GeminiImageEditProvider` implements it on `gemini-2.5-flash-image`. The retry loop, blocking finish-reason classification (`IMAGE_SAFETY` etc. fail fast; `IMAGE_OTHER` retries 3× with backoff) and structured logging currently inside `GaminiAiServie.generateImage` move to a shared helper (`src/shared/lib/ai/gemini/generate-image-content.ts`); both the style service and the new provider call it. The style flow's behavior must not change.

DI: bind `'IImageEditProvider'` → `GeminiImageEditProvider` in `container.server.ts`. Future providers (OpenAI, Flux) are new implementations of the same interface.

The interface deliberately omits `mask` and `quality`; Stage 3 extends it.

## API and Use Cases

New entity slice `src/entities/edit-project/` following the `generation` entity layout (interfaces / repositories / use-cases / contracts). Thin app routes.

| Route | Use case | Behavior |
| --- | --- | --- |
| `POST /api/projects` (multipart `file`) | `CreateProjectUseCase` | Validate PNG/JPEG ≤ 5 MB (reuse `ImageProcessor.validateImage`), create project named from the filename, upload the image, create the completed root version. Returns project + root version. 201. |
| `GET /api/projects?limit=20` | `GetProjectsUseCase` | The user's projects, newest-updated first, each with its latest version's `imageUrl` as thumbnail. |
| `GET /api/projects/[id]` | `GetProjectUseCase` | Owner-checked project with all versions ordered by `createdAt`. Missing or foreign → 404. |
| `POST /api/projects/[id]/edits` (JSON `{prompt, baseVersionId?}`) | `ApplyEditUseCase` | See [Credits Flow](#credits-flow). Returns the new version. 201. |
| `DELETE /api/projects/[id]` | `DeleteProjectUseCase` | Owner-checked; deletes every version's S3 object, then the row (versions cascade, credit transactions keep history via `SetNull`). 204. |
| `GET /api/projects/[id]/versions/[versionId]/download` | `GetProjectUseCase` (reused for ownership) | Streams the version image with `Content-Disposition: attachment; filename="edit-<projectId>-v<n>.<ext>"`, mirroring the existing generation download route. |

`IEditProjectRepository` covers: `createProject`, `findProjectById`, `findProjectsByUserId`, `touchProject` (updatedAt), `deleteProject`, `createVersion`, `findVersionById`, `findVersionsByProjectId`, `updateVersion`.

`ApplyEditUseCase.execute(userId, projectId, { prompt, baseVersionId? })`:

1. Load project; missing or foreign user → `AppError.notFoundError`.
2. Resolve the base version: `baseVersionId` if given (must belong to the project and be `completed`), else the newest `completed` version.
3. Check balance ≥ `EDIT_COST_CREDITS` (10) → else `AppError('Insufficient credits', INVALID_INPUT, 400)` (same shape as the style flow).
4. Create the version row: `status: processing`, `parentVersionId: base.id`, `prompt`, `costCredits: 10`.
5. Fetch the base image bytes from S3 by URL, call `IImageEditProvider.editImage`.
6. Save the output to S3, mark the version `completed` with its `imageUrl`, `touchProject`.
7. Deduct 10 credits and write the spend transaction with `editVersionId` — **after** success, in that order (matches the style flow).
8. Any failure in 5–6: mark the version `failed` with `errorMessage`, log, rethrow. Nothing is deducted.

Pricing constant: `src/shared/config/edit-pricing.config.ts` exporting `EDIT_COST_CREDITS = 10`, imported by both the use case and the chat UI badge.

## Credits Flow

-   The cost is displayed on the send button: `Edit image · 10 credits`.
-   The client disables send when the known balance is below cost, and the server re-checks regardless (server is the source of truth).
-   A 400 `Insufficient credits` response opens a modal: "You don't have enough credits to create this edit." with a **Buy credits** link to `/wallet`.
-   Failed generations charge nothing and say so in the chat ("credits were not charged").
-   Balance in the editor sidebar reuses the existing `useCreditBalance` feature and refreshes after every edit attempt.

## UI

New route group with its own layout — the editor does not use the app's `SidebarLayout`:

-   `src/app/(editor)/layout.tsx` — session guard (redirect `/auth`), dark theme scoped here (`dark` class + editor palette). Full-viewport, no container padding.
-   `src/app/(editor)/editor/page.tsx` — upload-first empty state: "Edit photos by simply asking." headline, drag-and-drop zone (PNG/JPEG ≤ 5 MB), recent sessions if any. Successful upload → `router.push('/editor/<projectId>')`.
-   `src/app/(editor)/editor/[projectId]/page.tsx` — the workspace.

Feature slice `src/features/photo-editor/`:

-   `api/client/services/project.service.ts` — axios calls: `createProject`, `getProjects`, `getProject`, `applyEdit`, `deleteProject`, `downloadHref`.
-   `model/use-projects.ts` — sidebar session list.
-   `model/use-editor.ts` — workspace state: project, versions, `activeVersionId`, `isEditing`, compare mode, zoom level; actions `sendPrompt` (bases on the active version), `selectVersion`, `undo`/`redo` (move the active pointer along parent/child), `download`, `deleteProject`.
-   `ui/editor-sidebar.tsx` — logo, **New edit**, session list with thumbnails, credits `⚡ N`, **Buy credits** → `/wallet`, **Account** → `/account`.
-   `ui/editor-workspace.tsx` — large active image; Original/Edited toggle; draggable before/after slider (`react-compare-slider`, already a dependency) comparing root vs active version; zoom in/out/reset (CSS transform); Download; Undo/Redo; bottom filmstrip "Original → Edit 1 → …" where clicking a version previews it and offers **Continue from here**.
-   `ui/editor-chat.tsx` — right panel. **Chat messages are derived from the version list** — there is no message table. Each edit version renders as a user bubble (its prompt) plus an AI bubble: `processing` → "Editing your image…", `completed` → templated "Done. Applied: <prompt>." (no LLM-generated text), `failed` → the error with a "credits were not charged" note and a Retry affordance. Suggested chips: the six spec chips (Remove background, Improve lighting, Make cinematic, Remove object, Change background, Enhance quality) plus the 12 catalog styles collapsed under "Styles". Prompt input with the `Edit image · 10 credits` send button.

View glue: `src/views/editor-page/`.

Follow-up prompts operate on the **active** version, which after each successful edit becomes the new version — so "Make it beige instead" naturally refines the latest edit, and selecting an older version branches from it. Versions are never overwritten.

## Validation and Errors

-   Prompt: zod, trimmed, 1–1000 chars.
-   Upload: PNG or JPEG only, ≤ 5 MB, validated by bytes via `ImageProcessor.validateImage` (WebP stays rejected).
-   `baseVersionId` must belong to the project and be `completed`, else 400.
-   Ownership failures are 404 (existence not leaked), matching `GetGenerationUseCase`.
-   Route error shape matches the existing generation routes (`{ error }` + status; `AppError` passthrough).

## Testing

Per the repo testing strategy: e2e-first, no unit tests unless asked.

`tests/e2e/specs/editor.spec.ts` (chromium, real dev server, seeded user via `signIn`):

1. Unauthenticated `/editor` redirects to `/auth`.
2. Upload a PNG → lands on `/editor/<id>`, workspace shows the image, the sidebar lists the session, the filmstrip shows "Original", the chat shows the cost badge `10 credits`.
3. Project deletion from the sidebar asks for confirmation and removes the session.

A real Gemini edit is **not** exercised in e2e (slow, paid). The `ApplyEdit` happy path and failure path are verified by direct API calls against the dev server during implementation (as done for the style flow), plus manual UI checks.

## Migration Procedure

Hand-written SQL migration (the repo has an unrelated pending payment migration owned by the maintainer, so `prisma migrate dev` must not be run):

1. Add `prisma/migrations/<ts>_add_edit_projects/migration.sql` creating `edit_project`, `edit_version`, the FK/indexes, and `ALTER TABLE credit_transaction ADD COLUMN "editVersionId" TEXT UNIQUE REFERENCES ...`.
2. Apply via direct SQL, then `prisma migrate resolve --applied`, then `prisma generate`.
3. Schema hunks staged selectively so the maintainer's uncommitted `payment_token` changes stay out of the commit.

## Known Limitations

-   Synchronous edit requests hold the HTTP connection for the model's latency; a job queue is a later cross-cutting improvement.
-   Chat history equals version history: free-form user messages that are not edit prompts do not exist in this model.
-   No pagination on versions within a project (bounded in practice by cost per edit).
