# 07 · Canvas Persistence

**Purpose**: Save the `CanvasDocument` as part of the project and restore it on load, independent of Konva internals.
**Audience**: Implementer of task 07.
**Last Updated**: 2026-09-29

## Context

Project data lives in `edit_project` / `edit_version` (`prisma/schema.prisma`) behind `IEditProjectRepository` (`src/entities/edit-project/api/server/interfaces/edit-project-repository.interface.ts`) and `PrismaEditProjectRepository`. Routes live under `src/app/api/projects/[id]/…`, use `getSession()`, resolve use-cases from `container` (`src/shared/lib/di/container.server.ts`) and map `AppError`/`ZodError` the way `edits/route.ts` does.

The canvas document is per-project and 1:1. It gets its own table so project list queries (`findProjectsByUserId`) don't load large JSON.

## Goal

Canvas state survives reloads, navigation and new sessions. Every change autosaves. Concurrent edits from two tabs are detected instead of silently overwritten.

## Scope

### Server

- Prisma model plus a **new** migration (never edit applied ones):

  ```prisma
  model edit_project_canvas {
    projectId String   @id
    document  Json
    revision  Int      @default(0)
    updatedAt DateTime @updatedAt
    project   edit_project @relation(fields: [projectId], references: [id], onDelete: Cascade)
    @@map("edit_project_canvas")
  }
  ```

  Add `canvas edit_project_canvas?` on `edit_project`.
- `src/entities/canvas/api/server/interfaces/canvas-repository.interface.ts`: `findByProjectId`, `save(projectId, document, expectedRevision)` → returns the new revision or throws a conflict.
- `src/entities/canvas/api/server/repositories/prisma-canvas.repository.ts`: upsert with `where: { projectId, revision: expected }` semantics (for example `updateMany` + count check, and `create` when `expected === 0`).
- Use-cases in `src/entities/canvas/api/server/use-cases/`:
  - `get-canvas.usecase.ts`: ownership check through `IEditProjectRepository.findProjectById` (404 for missing or foreign, same as `GetProjectUseCase`). Returns `{ document | null, revision }`. Runs the stored JSON through the Zod schema plus `schemaVersion` migration, and treats invalid stored data as `null`, with a logged warning.
  - `save-canvas.usecase.ts`: ownership check, `canvasDocumentSchema.parse`, and a size guard (for example ≤ 512 KB serialized). Also checks that every image `src` belongs to this project: it must match the project's version image URLs, or the `projects/{userId}/{projectId}/` key prefix for uploads (08). Then saves with the expected revision. A mismatch returns `AppError` with status 409.
- DTO `src/entities/canvas/api/server/contracts/save-canvas.dto.ts`: `{ document: canvasDocumentSchema, baseRevision: z.number().int().min(0) }`.
- Route `src/app/api/projects/[id]/canvas/route.ts`: `GET` and `PUT`, a thin adapter following the `edits/route.ts` error-mapping pattern.
- DI bindings in `container.server.ts`: `'ICanvasRepository'` → `PrismaCanvasRepository`, plus the use-cases via `toSelf()`.

### Client

- `src/entities/canvas/api/client/services/canvas.service.ts`: Axios `getCanvas(projectId, { signal })` and `saveCanvas(projectId, body, { signal })` returning data only (see `project.service.ts` for style).
- `src/entities/canvas/model/use-canvas-autosave.ts` (client), wired into `CanvasDocumentProvider`:
  - Load: fetch on mount. `null` → `createDefaultDocument()`. Dispatch `replace-document`, then enable autosave.
  - Save: debounce 800–1000 ms after the last command. Serialize saves one at a time (never two PUTs in flight). Keep `revision` from each response.
  - Flush on tab switch (provider stays mounted, so flush on `visibilitychange`/`pagehide` using `fetch(..., { keepalive: true })`).
  - Status for the UI: `'idle' | 'saving' | 'saved' | 'error' | 'conflict'`. Show it as a small "Saved / Saving…" indicator in the canvas toolbar.
  - 409 conflict: stop autosave and show "Canvas changed in another tab — Reload". Reload replaces the local document with the server copy.

## Out of Scope

- Version history of canvas documents, undo across reloads.
- Server-side rendering of documents (see 11).
- Real-time multi-user sync.

## Implementation Notes

- Keep the persisted JSON exactly equal to `CanvasDocument`. No Konva attrs and no UI state (`selectedElementId` stays client-only).
- The `src` ownership check blocks users from embedding arbitrary third-party URLs. That matters once the server fetches images for paid export or background removal (11–12, SSRF).
- `DeleteProjectUseCase` needs no change because of cascade delete. Uploaded asset S3 objects are a separate concern (08).
- Use `Prisma.JsonValue`. Cast through the Zod parse, never `as CanvasDocument`.

## Acceptance Criteria

- [ ] Add an image and text, reload the page, and the canvas renders identically.
- [ ] Navigate Canvas → Chat → Canvas → another project → back, and state is intact.
- [ ] The PUT rejects invalid docs (400), foreign projects (404) and foreign image URLs (400).
- [ ] Two tabs: the second tab's save after the first gets 409 and shows the reload prompt, with no silent overwrite.
- [ ] Deleting the project removes the canvas row.
- [ ] E2E (API level): PUT then GET round-trip returns an equal document (happy path). PUT with a stale `baseRevision` → 409 (edge case).

## Dependencies

02 (schema and model). UI wiring after 03.

## Risks / Edge Cases

- Autosave while the initial load is pending could overwrite the server doc with the default. Gate saves until load completes.
- `keepalive` requests are capped at about 64 KB in browsers. Large docs may not flush on page close. Accept this for MVP, since the debounce usually saves first.
- The stored doc may fail a newer schema. The migration function must handle it, or fall back to `null` with a warning, never crash the page.
