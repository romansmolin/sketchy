# Canvas AI Redesign Implementation Plan

**Purpose**: Step-by-step implementation plan for the Canvas AI Redesign feature.
**Audience**: Developers and LLM agents implementing the feature.
**Last Updated**: 2026-09-29

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Paid "✨ Redesign" canvas action that returns 3 validated `CanvasDocument` variants from one Gemini call, previewed with the Konva renderer and applied as one undoable step.

**Architecture:** Pure domain modules (history, variant normalization, AI context) live in `src/entities/canvas/model`. The server has a use case, a Prisma run repository and a Gemini adapter behind interfaces, wired with Inversify. The client adds a history-aware `useCanvasDocument`, a feature hook `useCanvasRedesign`, and a non-modal `Sheet` panel with read-only `CanvasViewport` previews.

**Tech Stack:** Next.js 16 route handlers, Prisma/Postgres, Inversify, zod, `@google/genai`, react-konva, Vitest (new dev dependency), Playwright.

**Spec:** [2026-09-29-canvas-ai-redesign-design.md](../specs/2026-09-29-canvas-ai-redesign-design.md)

## Global Constraints

- Cost: `CANVAS_AI_REDESIGN_COST_CREDITS = 15`, variant count 3, minimum valid variants 2. All three come from `canvas-pricing.config.ts` and are never literals elsewhere.
- Model: `process.env.GEMINI_CANVAS_REDESIGN_MODEL ?? 'gemini-2.5-flash'`. One `generateContent` call per run.
- No new canvas element types. The canvas size of a variant always equals the source's.
- Insufficient balance is 400 with the exact message `Insufficient credits` (the client's existing detection depends on it).
- Charge only after a completed run with at least 2 valid variants. A repeated `requestId` never charges twice.
- History cap is 50. `UPDATE_ELEMENT` calls coalesce within 1000 ms for the same element and the same key set.
- Konva never leaves `src/features/canvas-editor/ui`. Gemini sees only JSON context plus a PNG.

## Review Focus

- **Text auto-height write-back** after undo, apply, or preview mount must not create history or trigger autosave loops. The history tests (`syncTextHeight` records nothing) and the read-only preview (`onSyncTextHeight` is a no-op) cover this.
- **A variant using an image id that the AI duplicated or invented** must be rejected, never rendered with a foreign URL. The normalization tests cover it.
- **The user edits the canvas while generation runs.** Apply must confirm before replacing. The E2E Apply test runs with an unchanged document, and the drift check is a string comparison in `useCanvasRedesign`.
- **Closing the panel mid-generation** must keep the request result. The state lives in the workspace hook, not in the panel.
- **A network drop after the server already charged.** "Try again" reuses the same `requestId`, and the use-case test "repeated completed requestId" pins the server side.

---

### Task 1: Vitest + history core

**Files:**
- Create: `vitest.config.ts`, `src/entities/canvas/model/canvas-history.ts`, `src/entities/canvas/model/canvas-history.test.ts`
- Modify: `package.json` (add devDependency `vitest`, script `"test": "vitest run"`)

**Produces:**

```ts
interface CanvasHistoryState { present: CanvasDocument | null; past: CanvasDocument[]; future: CanvasDocument[]; lastCoalesceKey: string | null; lastAt: number }
createCanvasHistory(doc: CanvasDocument | null): CanvasHistoryState
applyHistoryCommand(state, command: CanvasDocumentCommand, now: number): CanvasHistoryState
applyHistoryDocument(state, doc: CanvasDocument): CanvasHistoryState   // one step
applyUntracked(state, command: CanvasDocumentCommand): CanvasHistoryState // no step
undoHistory(state) / redoHistory(state)
CANVAS_HISTORY_LIMIT = 50; CANVAS_HISTORY_COALESCE_MS = 1000
```

Tests:
- a command records a step;
- no-op commands (same reference returned) record nothing;
- coalescing within 1000 ms, and none after the window or with other keys;
- `applyHistoryDocument` is exactly one undo step;
- `applyUntracked` leaves `past` unchanged;
- undo/redo round trip;
- a new command clears `future`;
- the cap is 50.

### Task 2: Wire history into `useCanvasDocument`, renderer and toolbar

**Files:**
- Modify:
  - `src/entities/canvas/model/{types,use-canvas-document,use-project-canvas}.ts` and `src/entities/canvas/index.ts`
  - `src/features/canvas-editor/model/contracts.ts`
  - `src/features/canvas-editor/ui/viewport/{canvas-stage,canvas-text-node,canvas-element-node,canvas-image-node,canvas-node.types}.tsx`
  - `src/features/canvas-editor/ui/{canvas-workspace,toolbar/canvas-toolbar}.tsx`
  - `src/views/project-canvas-page/ui/project-canvas-page.tsx`
- Create: `src/features/canvas-editor/model/use-canvas-history-keyboard.ts`

**Produces:**
- `CanvasDocumentActions.applyDocument(doc)` and `CanvasDocumentActions.syncTextHeight(id, height)`.
- `UseCanvasDocumentResult.history: CanvasHistoryControls`, where `CanvasHistoryControls = { canUndo, canRedo, undo(), redo() }`.
- `UseProjectCanvasResult.history`.
- `CanvasViewportProps.readOnly?: boolean` and `onSyncTextHeight?: (id, height) => void`.
- `CanvasWorkspaceProps.history: CanvasHistoryControls`.

Verification: `npx tsc --noEmit`, the existing canvas E2E, and the new E2E undo test in Task 7.

### Task 3: Variant normalization + AI context (pure)

**Files:**
- Create: `src/entities/canvas/model/redesign/{types,normalize-redesign-variant,build-redesign-context}.ts` and `normalize-redesign-variant.test.ts`

**Produces:**

```ts
interface CanvasRedesignVariant { id: string; title: string; description: string; document: CanvasDocument }
type NormalizeResult = { ok: true; document: CanvasDocument; title: string; description: string } | { ok: false; reason: string }
normalizeRedesignVariant(raw: unknown, source: CanvasDocument, options: { instruction: string | null; index: number }): NormalizeResult
buildRedesignContext(source: CanvasDocument): CanvasRedesignContext
```

Tests:
- a valid variant is accepted;
- an unknown type is rejected;
- an unsupported font becomes `sans`;
- width ≤ 0 or non-finite is rejected;
- a new image id is rejected;
- a missing source image is rejected;
- duplicate ids are rejected;
- a changed `$49` is rejected without an instruction and accepted with one;
- an element entirely outside the canvas is clamped inside;
- `fontSize` 5000 is clamped;
- `#abc` is expanded, and `red` is rejected;
- the source is not mutated (deep-frozen input);
- the canvas size is forced to the source;
- image src/source are copied from the source.

### Task 4: Persistence + provider + use case

**Files:**
- Create:
  - `prisma/migrations/20260929130000_add_canvas_redesign_run/migration.sql`
  - `src/entities/canvas/api/server/interfaces/{canvas-redesign-provider,canvas-redesign-run-repository}.interface.ts`
  - `src/entities/canvas/api/server/repositories/prisma-canvas-redesign-run.repository.ts`
  - `src/entities/canvas/api/server/adapters/{canvas-redesign.prompt,gemini-canvas-redesign.provider}.ts`
  - `src/entities/canvas/api/server/lib/assert-canvas-images.ts`
  - `src/entities/canvas/api/server/use-cases/redesign-canvas.usecase.ts` and `redesign-canvas.usecase.test.ts`
- Modify:
  - `prisma/schema.prisma`
  - `src/shared/config/canvas-pricing.config.ts`
  - `src/entities/canvas/api/server/use-cases/save-project-canvas.usecase.ts` (use the extracted helper)
  - `src/shared/lib/di/container.server.ts`

Use-case tests (fakes):
- insufficient credits means no provider call and no run;
- success spends 15 exactly once, returns 3 variants, and marks the run completed;
- the AI returns 4 valid variants and the client gets 3;
- 2 valid variants is a success;
- 1 valid variant is 502, the run is failed, and nothing is spent;
- a provider throw is 502, the run is failed, and nothing is spent;
- a completed `requestId` repeat means no provider call, no spend, and the stored variants;
- a processing `requestId` is 409;
- a project not owned by the user is 404.

### Task 5: Route + client service

**Files:**
- Create: `src/entities/canvas/api/server/contracts/redesign-canvas.dto.ts`, `src/app/api/projects/[id]/canvas/redesign/route.ts`
- Modify: `src/entities/canvas/api/client/services/canvas.service.ts`, `src/entities/canvas/index.ts`

**Produces:** `redesignProjectCanvas(projectId, { requestId, document, instruction, preview: { mimeType: 'image/png', data } }): Promise<{ runId: string; variants: CanvasRedesignVariant[] }>`

### Task 6: Redesign UI

**Files:**
- Create: `src/features/canvas-editor/model/use-canvas-redesign.ts`, `src/features/canvas-editor/ui/redesign/{redesign-panel,redesign-variant-preview}.tsx`
- Modify: `contracts.ts` (services additions and `CanvasRedesignOutcome`), `canvas-toolbar.tsx`, `canvas-workspace.tsx`, `project-canvas-page.tsx`, `src/features/canvas-editor/index.ts`

Test ids:
- `canvas-redesign`
- `canvas-redesign-panel`
- `canvas-redesign-instruction`
- `canvas-redesign-cost`
- `canvas-redesign-generate`
- `canvas-redesign-loading`
- `canvas-redesign-variant-{index}` / `canvas-redesign-original`
- `canvas-redesign-apply`
- `canvas-redesign-regenerate`
- `canvas-redesign-error`
- `canvas-undo` / `canvas-redo`

### Task 7: E2E

**Files:**
- Create: `tests/e2e/specs/canvas-redesign.spec.ts`

Cases:
- open, cost, instruction in body, loading, 3 variants + original, select, apply (PUT body), undo via Cmd+Z restores, regenerate sends a new `requestId`, and a 400 `Insufficient credits` shows the modal;
- toolbar undo/redo after adding text.

### Verification

```bash
npm test
```

```bash
npx tsc --noEmit
```

```bash
npm run lint
```

```bash
npx prisma migrate dev
```

```bash
npm run e2e -- canvas-redesign.spec.ts canvas-workspace.spec.ts canvas.spec.ts
```
