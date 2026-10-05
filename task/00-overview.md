# Canvas Editor + Project Workspace: Overview

**Purpose**: Break the Canvas Editor work (react-konva) and the project-workspace/chat integration into small tasks that can each ship on their own.
**Audience**: Developers and LLM agents implementing the tasks in `task/`.
**Last Updated**: 2026-09-29

## Current State

What the repository looks like today (checked against the code, not assumed).

### Project = `edit_project`, chat = its version chain

- A "project" is the Prisma model `edit_project` (`prisma/schema.prisma`) with a chain of immutable `edit_version` rows (`parentVersionId`, `prompt`, `status`, `imageUrl`, `assistantNote`, `costCredits`).
- The "chat" is **not** a separate system. Each chat turn is one `edit_version`. `EditorChat` (`src/features/photo-editor/ui/editor-chat.tsx`) renders `versions.filter(v => v.parentVersionId !== null)` as turns.
- There is no conversation/message table. A prompt goes to `POST /api/projects/[id]/edits`, then `ApplyEditUseCase` (`src/entities/edit-project/api/server/use-cases/apply-edit.usecase.ts`), then Gemini through `IImageEditProvider`. Credits are spent only after the edit succeeds.

### Routing

- `src/app/(editor)/editor/page.tsx` renders `EditorHomePage` (upload dropzone). An upload creates a project and pushes `/editor/{id}`.
- `src/app/(editor)/editor/[projectId]/page.tsx` renders `EditorWorkspacePage` (`src/views/editor-page/ui/editor-workspace-page.tsx`). That page builds sidebar + image viewer + chat side by side and owns `useEditor(projectId)`.
- The `(editor)` route group has its own `<html class="dark">` layout with a session guard (`src/app/(editor)/layout.tsx`). It is separate from the `(app)` layout that uses the shadcn sidebar.
- Links to `/editor/{id}` exist in:
  - `src/features/photo-editor/ui/editor-sidebar.tsx`
  - `src/features/collage/model/use-collage.ts:97`
  - `src/views/editor-page/ui/editor-home-page.tsx:24`
  - `src/widgets/sidebar/ui/variants/variant-01.tsx:47` (`/editor`)
  - e2e specs `tests/e2e/specs/editor.spec.ts`, `collage.spec.ts`, `sign-out.spec.ts`

### State and data access

- Client state uses plain `useState` hooks (`useEditor`, `useProjects`) plus Axios services (`src/features/photo-editor/api/client/services/project.service.ts`). RTK Query is configured (`src/shared/store/store.ts`) but this area doesn't use it.
- Server side follows route handler → use-case → repository interface → Prisma repository. DI uses string tokens in `src/shared/lib/di/container.server.ts` (`'IEditProjectRepository'`, `'IImageEditProvider'`, `'ICreditRepository'`).
- Images are stored on S3 by `LocalStorage.saveProjectImage` (`src/shared/lib/storage/local-storage.ts`) at key `projects/{userId}/{projectId}/{versionId}.{ext}`. They are served as **public S3 URLs** (`https://{bucket}.s3.{region}.amazonaws.com/...`). The download route proxies the upstream (`src/app/api/projects/[id]/versions/[versionId]/download/route.ts`).

### What does not exist

- No canvas library, no canvas model or tables, no canvas UI.
- No unit-test runner. Only Playwright e2e (`tests/e2e/`).
- `src/entities/edit-project/` has no `index.ts` public API. Route handlers and the DI container deep-import its files. This is an existing deviation from `docs/llm/project-architecture.md`.

## Target Architecture

```text
/editor/[projectId]                 -> redirect to ./chat (backward compatible)
/editor/[projectId]/chat            -> existing chat editor (image viewer + EditorChat)
/editor/[projectId]/canvas          -> new react-konva canvas editor
          ^ shared layout: src/app/(editor)/editor/[projectId]/layout.tsx
            - ProjectWorkspaceProvider (project, versions, chat actions, balance)
            - CanvasDocumentProvider   (canvas domain state + command dispatch)
            - EditorSidebar + Chat/Canvas tab switcher
```

We keep the existing `/editor/[projectId]` URL family and do not add a parallel `/project/:id` tree. It is already project-centric, and every current entry point pushes there.

Data flow for canvas edits (one write path for UI now and for chat later):

```text
UI gesture (Konva)  ─┐
                     ├─> CanvasCommand ─> applyCanvasCommand(doc, cmd) ─> CanvasDocument ─> react-konva renderer
Chat (future)      ──┘                                                       │
                                                                              └─> debounced PUT /api/projects/[id]/canvas
```

### Layer placement (FSD)

| Concern | Location |
| --- | --- |
| `CanvasDocument` types, Zod schema, commands, pure reducer | `src/entities/canvas/model/` (no Konva, no React) |
| Canvas client state container (context + reducer + autosave) | `src/entities/canvas/model/` (client files) |
| Canvas persistence server (repository, use-cases, DTOs) | `src/entities/canvas/api/server/` |
| Canvas client services | `src/entities/canvas/api/client/services/` |
| Konva renderer, toolbar, inspector, export | `src/features/canvas-editor/` |
| Existing chat UI and `useEditor` | `src/features/photo-editor/` (reused, not rewritten) |
| Workspace shell (tabs, providers, sidebar) | `src/widgets/project-workspace/` |
| Tab pages | `src/views/editor-page/` (new `ProjectChatPage`, `ProjectCanvasPage`) |

## Task Order

| # | Task | Depends on |
| --- | --- | --- |
| 01 | [Project workspace routing + chat integration](./01-project-workspace-routing.md) | — |
| 02 | [Canvas domain model and commands](./02-canvas-domain-model.md) | — |
| 03 | [Canvas foundation (react-konva)](./03-canvas-foundation.md) | 01, 02 |
| 04 | [Image elements](./04-image-elements.md) | 03 |
| 05 | [Selection and transformations](./05-selection-and-transformations.md) | 04 |
| 06 | [Text elements](./06-text-elements.md) | 05 |
| 07 | [Canvas persistence](./07-canvas-persistence.md) | 02 (UI wiring after 03) |
| 08 | [Canvas image upload](./08-canvas-image-upload.md) | 04, 07 |
| 09 | [PNG export](./09-png-export.md) | 04, 06 |
| 10 | [Chat → canvas command boundary](./10-chat-canvas-command-boundary.md) | 01, 02, 07 |
| 11 | [Paid HD export + watermark](./11-paid-hd-export.md) (follow-up) | 09 |
| 12 | [Background removal smart tool](./12-background-removal.md) (follow-up) | 04, 07 |

01 and 02 can run in parallel. 07's server half (schema, API) can start right after 02.

Tasks 11–12 come from the earlier product agreement: HD export costs credits, and background removal through an external API is a paid tool. They are optional follow-ups, not part of the canvas MVP.

## Architectural Decisions

1. **The app owns the persisted model.** `CanvasDocument` is ours and is validated by Zod. `stage.toJSON()` is never persisted. Konva only renders.
2. **Commands are the only write path.** Every change goes through `CanvasCommand` + a pure `applyCanvasCommand`. The UI uses it now and chat/AI will use it later. Chat never imports Konva.
3. **The canvas belongs to the existing project.** A new 1:1 table `edit_project_canvas` (JSON document + `revision`) is keyed by `projectId` with cascade delete. We add no new project type.
4. **Nested routes under `/editor/[projectId]`.** A shared layout keeps the providers mounted, so switching Chat ↔ Canvas keeps the in-flight edit, the unsaved canvas state and the credit balance.
5. **Resolve fonts by semantic key.** The document stores `fontKey` (`'sans' | 'mono' | 'serif'`), never the hashed `next/font` family name.
6. **Store geometry in document units.** `x/y/width/height/rotation` are in artboard pixels. Transformer scale is normalized back to `width/height` with `scale = 1`.
7. **Client-only renderer.** Konva is loaded through `next/dynamic({ ssr: false })` so the Node `canvas` package is never pulled in.

## Important Risks

- **CORS on S3 images.** Images are cross-origin public S3 URLs, and exporting a tainted canvas throws `SecurityError`. The bucket CORS config is not in the repo (see 09).
- **Dependency approval.** `konva` and `react-konva` are new dependencies, which `CLAUDE.md` says need explicit approval. `react-konva` must match React 19.2.
- **React Compiler** (`reactCompiler: true` in `next.config.ts`) together with imperative Konva refs: check that memoization doesn't break Transformer node attachment.
- **Save conflicts.** Two tabs editing one canvas could overwrite each other. `revision`-based optimistic concurrency is planned in 07.
- **No unit-test runner.** Reducer tests would need Vitest or Jest, which is a new dependency. Otherwise coverage is Playwright-only, and that is hard to use for asserting canvas pixels.
- **Client-side paywall.** Gating HD export on the client can be bypassed. See 11.

## Out of Scope

- Shapes, stickers, multiple artboards, size templates, layers panel, grouping, snapping/guides, canvas undo/redo history.
- AI/chat-driven canvas actions (only the boundary is built, in 10).
- Blank canvas projects without an uploaded root image. Every project still starts with an upload.
- Real-time collaboration.
- Renaming `/editor` to `/project`.
