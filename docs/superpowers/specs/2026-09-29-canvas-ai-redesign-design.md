# Canvas AI Redesign — Design

**Purpose**: Define the design of the paid "AI Redesign" canvas action: one Gemini call returns 3 alternative `CanvasDocument` layouts, which the server validates and normalizes, the user previews, and one of them is applied as a single undoable step.
**Audience**: Developers and LLM agents implementing or reviewing the feature.
**Last Updated**: 2026-09-29

## Decisions Already Made

These were agreed with the product owner before this spec was written.

| # | Decision |
| --- | --- |
| Undo | Generic snapshot undo/redo in `useCanvasDocument` for all document changes. Applying a redesign is one history step. |
| Tests | Add `vitest` (dev dependency) for domain, normalization, history and use-case tests. UI flow tests use Playwright with the redesign API mocked. |
| Idempotency | New table `canvas_redesign_run`, unique on `(userId, requestId)`. A repeated `requestId` never charges twice. |
| Charging | 2 or more valid variants: success, full price. 0–1 valid variants: failure, no charge. |
| AI call | **One** Gemini call returns all 3 variants. The prompt requires three different creative directions: minimal, bold, editorial. |
| Model | `gemini-2.5-flash` by default. Override with the `GEMINI_CANVAS_REDESIGN_MODEL` env var. |
| Price | 15 credits in `canvas-pricing.config.ts`. It is a config constant, never a literal in the UI or the use case. |
| Schema | No new element types. Only `image`, `text` and background. No shapes or badges. |
| Race | A document snapshot is taken at request time. Apply shows a confirmation when the current document differs from it. No server revision. |
| Analytics | The repository has no analytics framework, so no events are added. |

## Current State (relevant facts)

- `CanvasDocument` v1 (`src/entities/canvas/model/types.ts`) contains `image` and `text` elements plus a `transparent` or `solid` background. Fonts are the semantic keys `sans | serif | mono`, weights are `400 | 700`, and align is `left | center | right`.
- There is no crop model. An image element's `width`/`height` stretch the bitmap.
- Text height is auto-measured: `CanvasTextNode` writes the measured height back through `onChangeElement`.
- Premium actions follow a fixed shape: page-level `services` in `ProjectCanvasPage`, a use case that checks balance first and charges after success (`RemoveBackgroundUseCase`), and `'Insufficient credits'` 400, which opens `InsufficientCreditsModal`.
- `SaveProjectCanvasUseCase.assertImagesBelongToProject` already restricts image URLs to the project's versions.
- `@google/genai` supports `responseMimeType: 'application/json'` together with `responseJsonSchema`.
- The UI kit has `Sheet` (Radix Dialog) but no `Dialog` or `Textarea`.

## Architecture

```text
CanvasWorkspace ── Redesign button ──> RedesignPanel (Sheet, non-modal)
      │                                     │  instruction, cost, Generate
      │                                     ▼
      │                            useCanvasRedesign (feature model)
      │                                     │  preview PNG (renderer.exportPng, ≤1024px)
      │                                     ▼
      │                        services.generateRedesign(...)  (ProjectCanvasPage)
      │                                     │
      │                    POST /api/projects/[id]/canvas/redesign
      │                                     ▼
      │                          RedesignCanvasUseCase
      │               ownership → validate source → idempotency → balance
      │                                     ▼
      │                 ICanvasRedesignProvider (Gemini, JSON schema)
      │                                     ▼
      │           normalizeRedesignVariant (pure) × N → keep ≤ 3 valid
      │                                     ▼
      │                 run completed → spendCredits(15) → variants
      ▼                                     │
actions.applyDocument(variant)  <── Apply ──┘   (one history step, selection cleared)
```

Konva is used only in the renderer: the main viewport and the read-only preview viewports. Gemini receives a compact JSON context and a PNG. It never sees Konva.

## Server

### Config

`src/shared/config/canvas-pricing.config.ts`:

```ts
export const CANVAS_AI_REDESIGN_COST_CREDITS = 15
export const CANVAS_AI_REDESIGN_VARIANT_COUNT = 3
/** Fewer valid variants than this = failed run, no charge. */
export const CANVAS_AI_REDESIGN_MIN_VARIANTS = 2
```

### Persistence: `canvas_redesign_run`

```prisma
model canvas_redesign_run {
  id           String           @id @default(cuid())
  userId       String
  projectId    String
  requestId    String
  status       GenerationStatus // processing | completed | failed (existing enum)
  instruction  String?
  costCredits  Int
  variants     Json?
  errorMessage String?
  createdAt    DateTime         @default(now())
  updatedAt    DateTime         @updatedAt

  project edit_project @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@unique([userId, requestId])
  @@index([projectId])
  @@map("canvas_redesign_run")
}
```

The migration goes in `prisma/migrations/20260929130000_add_canvas_redesign_run/`.

Repository `ICanvasRedesignRunRepository` (Prisma implementation):

- `findByRequestId(userId, requestId)`
- `createProcessing(input)`: returns `{ created: true, run }`, or `{ created: false, run }` when the unique constraint fires (Prisma `P2002`). In that case it re-reads the existing row.
- `markCompleted(id, variants)`
- `markFailed(id, errorMessage)`

### Provider: `ICanvasRedesignProvider`

```ts
interface CanvasRedesignRequest {
    context: CanvasRedesignContext  // compact JSON, see Prompt
    preview: { buffer: Buffer; mimeType: 'image/png' }
    instruction: string | null
    variantCount: number
}
interface ICanvasRedesignProvider {
    /** Raw, untrusted variants as parsed from the model's JSON. Never applied directly. */
    generate(input: CanvasRedesignRequest): Promise<{ variants: unknown[] }>
}
```

`GeminiCanvasRedesignProvider` (`src/entities/canvas/api/server/adapters/`) makes one `generateContent` call with `responseMimeType: 'application/json'`, `responseJsonSchema` and `systemInstruction`. The model comes from `GEMINI_CANVAS_REDESIGN_MODEL` with fallback `gemini-2.5-flash`. There is no retry loop. The provider throws on blocked content, empty output or unparsable JSON.

### Prompt (`canvas-redesign.prompt.ts`, pure, separate from the chat prompt)

System instruction:

- Role: professional visual designer improving an existing design while preserving its intent and assets.
- Focus on hierarchy, composition, spacing, typography, readability, balance and visual impact.
- Return exactly `variantCount` variants with clearly different directions: 1 clean/minimal, 2 bold/promotional, 3 balanced/editorial. Small nudges of the same layout are not acceptable.
- Canvas size is fixed. Keep every image (same `id`) and do not invent images. Layout, size, order and opacity of images may change.
- Text may be restyled and lightly rewritten. Without an explicit request, never change prices, percentages, dates, numbers, product or brand names, or legal text. Text elements may be added or removed.
- Allowed values only: fonts `sans|serif|mono`, weights `400|700`, align `left|center|right`, colors `#rrggbb`, background `transparent|solid`.
- Output only JSON that matches the schema. No prose.

User content: the preview image part, the canvas size, the list of available fonts, the list of supported element types, the context JSON, and the user instruction (or "General professional redesign." when it is empty).

The context JSON sent to the model is built from the source document. It contains no URLs:

```ts
{
  canvas: { width, height },
  background,
  elements: [
    { id, type: 'image', x, y, width, height, rotation, opacity, aspectRatio, locked? },
    { id, type: 'text', x, y, width, height, rotation, opacity, text, fontFamily, fontSize, fontWeight, align, fill, lineHeight, locked? },
  ]  // z-order: first = bottom
}
```

Response JSON schema (one flat element shape, so it works with Gemini's schema subset):

```ts
{ variants: [{ title, description, background: { type, color? },
    elements: [{ id, type, x, y, width, height, rotation?, opacity?,
                 text?, fontFamily?, fontSize?, fontWeight?, align?, fill?, lineHeight? }] }] }
```

### Validation + normalization (`src/entities/canvas/model/redesign/normalize-redesign-variant.ts`, pure)

`normalizeRedesignVariant(raw, source, options) → { ok: true, variant } | { ok: false, reason }`

The source document is never mutated, and the output is a new object.

**Reject** the variant when:

- `raw` is not an object, or `elements` is not an array;
- an element type is not `image` or `text`;
- IDs are missing or duplicated;
- any geometry value is not finite, or `width`/`height` is ≤ 0 (this includes negative width);
- an `image` id is not an image in the source, meaning a new or foreign asset;
- a source image is missing from the variant (assets must be preserved);
- a color is not `#rgb`/`#rrggbb`;
- text is longer than 2000 characters, or there are more than `CANVAS_MAX_ELEMENTS` elements;
- options have no `instruction` and a numeric token from the source text (for example `$49`, `20%`, `2026`) no longer appears in the variant's combined text;
- the final document fails `canvasDocumentSchema` (a last-line check).

**Normalize** (repair small issues):

- `version`, `width` and `height` always come from the source. The canvas size is never changed.
- Image `src`, `source`, `naturalWidth` and `naturalHeight` are copied from the source element with the same id. The AI's values are ignored.
- The image box keeps the source element's aspect ratio. If the AI box covers ≥ 90% of the artboard in both dimensions, use cover (background role); otherwise use contain, centered in the AI box.
- An unknown `fontFamily` falls back to `sans`. `fontWeight` becomes `700` if ≥ 550, else `400`. An unknown `align` falls back to `left`.
- `fontSize` is clamped to `[8, min(1000, canvas height)]`. `lineHeight` is clamped to `[0.8, 3]` (default 1.2). `opacity` is clamped to `[0, 1]` (default 1). `rotation` defaults to 0 and is normalized to (-360, 360).
- `#rgb` is expanded to `#rrggbb`.
- An element entirely outside the artboard is moved inside (clamped). Partially outside is kept, because bleeding off the edge is valid.
- Text that is empty after trimming is dropped.
- `locked` is copied from the source by id. A locked source element keeps its geometry.
- Title and description are trimmed and capped at 60 and 200 characters, with fallbacks "Variant N" and "".

### Use case: `RedesignCanvasUseCase.execute(userId, projectId, dto)`

1. The project must exist and belong to the user, else 404.
2. `dto.document` must pass `canvasDocumentSchema`, stay within the 512 KB cap, and satisfy the image-ownership check. The check is extracted from `SaveProjectCanvasUseCase` into a shared helper `assertCanvasImagesBelongToProject`, used by both.
3. Idempotency: look up `(userId, requestId)`.
   - `completed` returns the stored variants with no charge and no AI call.
   - `processing` returns 409 `Redesign already in progress`.
   - `failed` returns 502 with the stored message.
   - A run that belongs to another project returns 404.
4. If the balance is below the cost, return 400 `Insufficient credits`. No run is created.
5. `createProcessing`. On a race (`created: false`), handle it as in step 3.
6. Call the provider. If it throws, run `markFailed` and return 502 `AI redesign failed. You were not charged.`
7. Normalize every raw variant, keep the first `VARIANT_COUNT` valid ones, and log the rejection reasons.
8. With fewer than `MIN_VARIANTS` valid, run `markFailed` and return 502 `Could not create enough valid designs. You were not charged.`
9. `markCompleted(variants)`, then `spendCredits({ amount: 15, reason: 'Canvas AI redesign' })`. A bookkeeping failure after success is logged, not thrown, following the `RemoveBackgroundUseCase` pattern. Completing first means a retry after a crash can never charge a second time.
10. Return `{ runId, variants: [{ id, title, description, document }] }`.

### Route: `POST /api/projects/[id]/canvas/redesign`

Request DTO (zod):

```ts
{
  requestId: z.string().uuid(),
  document: unknown,              // validated in the use case
  instruction: z.string().trim().max(500).optional(),
  preview: { mimeType: z.literal('image/png'), data: base64 string ≤ 4_000_000 chars },
}
```

Responses:

- 200 `{ runId, variants }` on success.
- 400 on validation errors or `Insufficient credits`.
- 401 when unauthenticated.
- 404 when the project is missing.
- 409 when the run is in progress.
- 502 when the AI fails.

Error handling is the same as in the `remove-background` route.

## Client

### History: `useCanvasDocument`

The history lives in a pure module, `canvas-history.ts`, and the hook wraps it.

- `past: CanvasDocument[]` and `future: CanvasDocument[]` hold snapshots, up to 50 entries.
- Every document command records a history step, with one exception. An `UPDATE_ELEMENT` for the same element with the same set of patch keys within 1000 ms of the previous one is **coalesced**, so inspector typing and nudges don't create dozens of steps.
- `actions.applyDocument(doc)` replaces the whole document as **one** step. This is what redesign Apply uses.
- `actions.syncTextHeight(id, height)` applies without recording, so the auto-measured text height never creates history.
- `replaceDocument(doc)` (initial load) resets history.
- Controls `{ canUndo, canRedo, undo, redo }` are returned as `history`. Undo and redo go through the same state, so autosave persists them normally.

Renderer contract: `CanvasViewportProps` gains an optional `onSyncTextHeight`, which falls back to `onChangeElement`, and `readOnly`. With `readOnly`, nodes are not draggable, the stage has no selection or transformer, and there is no keyboard handling.

Keyboard: `useCanvasHistoryKeyboard` handles Cmd/Ctrl+Z (undo), and Shift+Cmd/Ctrl+Z or Ctrl+Y (redo). It is ignored inside editable targets.

Toolbar: Undo and Redo icon buttons, plus the `✨ Redesign` `PremiumActionButton` with the cost from services.

### Redesign flow: `useCanvasRedesign` + `RedesignPanel`

State lives in the workspace, not in the panel, so closing the panel keeps an in-flight request.

```text
idle → (open) form → generating → results → applied (panel closes)
                        ↘ error (form with message; "Try again" reuses requestId after network errors)
```

- **Form**: an optional textarea "What would you like to improve?" with the placeholder "Make it cleaner, more premium, improve text hierarchy…", the line "This will use 15 credits. You have N.", and [Cancel] [Generate 3 designs]. Every Generate click creates a new `requestId`, which is the paid confirmation.
- **Generating**: rotating status text "Analyzing your design…" and then "Creating alternatives…", above skeletons shaped like the results (one large, one per variant). The panel can be closed ("Hide"). The Canvas stays editable because the result is only a proposal, and Apply checks for drift.
- **Preview for AI**: `renderer.exportPng({ pixelRatio: min(1, 1024 / max(w, h)) })`, base64 encoded. If the export fails, show an error and make no request, so no charge.
- **Results**: results come first. A large preview of the selected variant has an "Original / <variant>" toggle for comparison, with the variant description below it. Under it is a row of variant thumbnails in the artboard's aspect ratio. Every preview is a read-only `CanvasViewport` (the same Konva renderer). The instruction moves into a collapsed "Refine and regenerate" section. Buttons: [Regenerate · ⚡15] (a new `requestId` from the current document, paid again) and [Apply "<variant title>"].
- **Apply**: if `JSON.stringify(current) !== sourceJson`, a confirmation reads "Your design changed after these variants were generated. Applying this variant will replace the current design." Then `actions.applyDocument(variant.document)`, clear the selection, close the panel, and show a toast "Redesign applied" with an **Undo** action.
- **Errors**:
  - Insufficient credits opens the existing `InsufficientCreditsModal` (page services).
  - 409 shows "Already generating".
  - 502 and others show the message.
  - A network error with no status keeps the same `requestId` for "Try again".

Services contract additions (`CanvasWorkspaceServices`):

```ts
redesignCost: number
redesignVariantCount: number
generateRedesign(input: { document: CanvasDocument; preview: Blob; instruction: string; requestId: string }):
    Promise<CanvasRedesignOutcome>
// CanvasRedesignOutcome = { ok: true; variants } | { ok: false; retryable: boolean; message: string | null }
```

The page implements it: an API call, balance refresh on success, and the insufficient-credits modal.

## File Map

| Area | Files |
| --- | --- |
| Config | `src/shared/config/canvas-pricing.config.ts` (edit) |
| Prisma | `prisma/schema.prisma` (edit), `prisma/migrations/20260929130000_add_canvas_redesign_run/migration.sql` (new) |
| Domain (pure) | `src/entities/canvas/model/canvas-history.ts`, `src/entities/canvas/model/redesign/{types,normalize-redesign-variant,build-redesign-context}.ts` (new) |
| Client state | `src/entities/canvas/model/use-canvas-document.ts`, `use-project-canvas.ts`, `types.ts`, `index.ts` (edit) |
| Server | `api/server/interfaces/{canvas-redesign-provider,canvas-redesign-run-repository}.interface.ts`, `adapters/{gemini-canvas-redesign.provider,canvas-redesign.prompt}.ts`, `repositories/prisma-canvas-redesign-run.repository.ts`, `use-cases/redesign-canvas.usecase.ts`, `contracts/redesign-canvas.dto.ts`, `lib/assert-canvas-images.ts` (new); `save-project-canvas.usecase.ts` (edit); `container.server.ts` (edit) |
| Route | `src/app/api/projects/[id]/canvas/redesign/route.ts` (new) |
| Client service | `src/entities/canvas/api/client/services/canvas.service.ts` (edit) |
| Feature UI | `src/features/canvas-editor/model/{contracts,use-canvas-redesign,use-canvas-history-keyboard}.ts`, `ui/redesign/{redesign-panel,redesign-document-preview}.tsx`, toolbar, workspace, stage, text node (edit/new) |
| Page | `src/views/project-canvas-page/ui/project-canvas-page.tsx` (edit) |
| Tests | `vitest.config.ts`, `package.json` script `test`; `*.test.ts` next to the domain and use-case files; `tests/e2e/specs/canvas-redesign.spec.ts` |

## Testing

Unit tests (Vitest):

- **Normalization**:
  - a valid variant is accepted;
  - an unknown element type is rejected;
  - an unsupported font falls back to `sans`;
  - invalid dimensions are rejected;
  - a new image id is rejected, and a missing image is rejected;
  - a changed price is rejected without an instruction and allowed with one;
  - an out-of-canvas element is clamped;
  - an extreme `fontSize` is clamped;
  - the source document is not mutated.
- **History**:
  - a command records a step;
  - coalescing works;
  - `applyDocument` is one step;
  - `syncTextHeight` records nothing;
  - undo/redo work, and a new command clears redo;
  - the cap is 50.
- **Use case** (fakes for the repositories and the provider):
  - insufficient credits means no provider call and no run;
  - success charges exactly 15 once and returns ≤ 3 variants, even when the AI returns more;
  - 2 valid variants is a success;
  - 1 valid variant fails with no charge;
  - a provider throw fails with no charge;
  - a repeated completed `requestId` returns the stored variants with no AI call and no charge;
  - a processing `requestId` returns 409.

E2E (Playwright, with the redesign endpoint and the canvas document mocked):

- the panel opens and shows the cost;
- the instruction is sent in the request body;
- the loading state is visible;
- 3 variants plus Original are shown, and a variant can be selected;
- Apply replaces the canvas (checked on the PUT body);
- Undo (Cmd+Z and the toast action) restores the original;
- Regenerate sends a new `requestId`;
- a 400 `Insufficient credits` shows the modal.

## Out of Scope

- Image generation inside redesign, object removal, background generation.
- New fonts, shapes, badges, SVG, or text backgrounds.
- Brand kits, multi-format campaigns, multi-page layouts, video, animation, collaboration.
- Analytics events (no analytics framework exists).
- A server revision model.
- Changes to the stored credit transaction schema (the run id is not linked on the credit transaction).
