# Social Tools Implementation Plan

**Purpose**: Step-by-step plan for moving the social-content features out of the canvas editor into four sidebar tools (Meme generator, Thumbnail maker, Banner maker, Social formats).
**Audience**: Developers and LLM agents executing the plan.
**Last Updated**: 2026-09-30

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the overloaded canvas editor workflow with four focused tools. Each tool has its own sidebar entry, and all of them are built on the existing `CanvasDocument` engine.

**Architecture:** Template tools (meme, thumbnail, banner) are thin form-plus-preview screens over one project canvas. They use `useProjectCanvas` for load, autosave and undo, and find their fields through a persisted template `slot` on elements. Social formats moves the paid creative-series UI from an editor sheet to its own page. The editor loses Templates, Series and the duplicate Remove background button.

**Tech Stack:**
- Next.js 16 App Router, React, TypeScript
- react-konva renderer (read-only preview)
- Zod
- Prisma (no schema change)
- vitest (unit), Playwright (e2e)

**Spec:** `docs/superpowers/specs/2026-09-30-social-tools-design.md`

## Global Constraints

- Code style: 4-space indent, single quotes, no semicolons, print width about 120. The repo has no prettier config, so never run bare `prettier --write`. If formatting is needed, use `npx prettier --tab-width 4 --single-quote --no-semi --print-width 120 --trailing-comma es5 --write <file>`.
- Do not commit unless the user asks. The "Checkpoint" steps only verify.
- No new npm dependencies.
- New fields on persisted types must be `.optional()` in `canvas-document.schema.ts`. The `AssertAssignable` guard there must keep compiling.
- Social formats price: `CANVAS_SERIES_COST_PER_FORMAT_CREDITS` (3) from `src/shared/config/canvas-pricing.config.ts`. Never hard-code the number.
- Tool ids: `meme | thumbnail | banner | formats`. Routes are `/tools/[tool]` and `/tools/[tool]/[projectId]?canvas=<id>`.
- Canvas limit per project: `CANVAS_MAX_CANVASES_PER_PROJECT` (30). Show API errors with `apiErrorMessage`.
- Unit tests are colocated `src/**/*.test.ts`, node environment, and cannot use React hooks. Keep logic in pure `.ts` modules.
- E2E runs against a dev server on `http://localhost:3000` with the seeded user. Canvas endpoints are mocked with `tests/e2e/support/canvas-api-mock.ts`.

## Review Focus

- **Type, then leave within the 800 ms debounce** (for example, click "Open in editor"). The text must be in the editor. Covered: Task 6 e2e "open in editor right after typing".
- **Switching template keeps the user's non-empty texts and photo crop.** Covered: Task 1 `reapplyTemplate` unit test.
- **Picking a project with no completed image** must show a toast and create no canvas. Covered: Task 5 unit test of `buildToolStartDocument` (throws `ToolStartError`).
- **Double-clicking a project card** must create only one canvas. Covered: Task 5 `useStartToolSession` pending guard. The e2e in Task 6 asserts exactly one POST.
- **A tool URL pointing at a canvas not made by this tool** must show the guard, not a broken form. Covered: Task 6 e2e "guard for foreign design".

---

## File Map

| Path | Task | Responsibility |
| --- | --- | --- |
| `src/entities/canvas/model/types.ts` | 1 | `CanvasSlot`, `slot?` on elements, `templateId?` on document |
| `src/entities/canvas/model/canvas-document.schema.ts` | 1 | Optional `slot` and `templateId` |
| `src/entities/canvas/model/canvas-operations.ts` | 1 | Duplicate drops `slot` |
| `src/entities/canvas/model/templates/apply-template.ts` | 1 | Sets `slot` and `templateId` |
| `src/entities/canvas/model/templates/extract-template-bindings.ts` | 1 | Slot-first bindings |
| `src/entities/canvas/model/templates/slots.ts` (+ test) | 1 | `findSlotElement`, `readSlotTexts`, `reapplyTemplate` |
| `src/entities/canvas/model/redesign/normalize-redesign-variant.ts` | 1 | Carries text `slot` |
| `src/entities/canvas/model/create-creative-variants.ts` | 2 | `texts` override |
| `src/entities/canvas/api/server/contracts/project-canvases.dto.ts` | 2 | `texts` in the series DTO |
| `src/entities/canvas/api/server/use-cases/generate-creative-series.usecase.ts` | 2 | Passes `texts` |
| `src/entities/canvas/api/client/services/canvas.service.ts` | 2 | `texts` in the client input |
| `src/entities/canvas/model/measure-image.ts` | 3 | `measureImage`, `loadProjectImageContent` |
| `src/features/canvas-editor/model/canvas-file-name.ts` (+ test) | 3 | Download file names |
| `src/features/canvas-editor/model/use-canvas-export.ts` | 3 | Shared PNG/HD export plus the insufficient-credits state |
| `src/features/canvas-editor/ui/insufficient-credits-modal.tsx` | 3 | Modal moved from the page |
| `src/views/project-canvas-page/ui/project-canvas-page.tsx` | 3, 4 | Uses the shared export; no series |
| `src/features/canvas-editor/ui/toolbar/canvas-toolbar.tsx` | 4 | Slimmer toolbar |
| `src/features/canvas-editor/ui/canvas-workspace.tsx` | 4 | No templates or series panels |
| `src/features/canvas-editor/model/contracts.ts` | 4 | Drops series contracts |
| `src/features/canvas-editor/ui/inspector/text-panel.tsx` | 4 | Effects collapsed |
| `src/features/social-tools/**` | 5–7 | Tool definitions, session start, forms, formats flow |
| `src/features/photo-editor/ui/project-session-list.tsx` | 5 | `onOpen` prop |
| `src/views/social-tool-start-page/**` | 5 | Start screen |
| `src/views/social-tool-page/**` | 6, 7 | Template tool page and formats page |
| `src/app/(app)/(contained)/tools/[tool]/page.tsx` | 5 | Start route |
| `src/app/(app)/tools/[tool]/[projectId]/page.tsx` | 6, 7 | Tool route |
| `src/widgets/sidebar/ui/variants/variant-01.tsx` | 5 | Social tools group, "Editor" label |
| `tests/e2e/specs/*.spec.ts` | 4–7 | E2E updates |

---

### Task 1: Persisted template slots and `reapplyTemplate`

**Files:**
- Modify: `src/entities/canvas/model/types.ts`
- Modify: `src/entities/canvas/model/canvas-document.schema.ts`
- Modify: `src/entities/canvas/model/canvas-operations.ts` (`duplicateCanvasElement`)
- Modify: `src/entities/canvas/model/templates/types.ts`
- Modify: `src/entities/canvas/model/templates/apply-template.ts`
- Modify: `src/entities/canvas/model/templates/extract-template-bindings.ts`
- Modify: `src/entities/canvas/model/redesign/normalize-redesign-variant.ts` (`normalizeText`, unlocked path)
- Create: `src/entities/canvas/model/templates/slots.ts`
- Modify: `src/entities/canvas/model/templates/index.ts`, `src/entities/canvas/index.ts`
- Test: `src/entities/canvas/model/templates/slots.test.ts`, `src/entities/canvas/model/redesign/normalize-redesign-variant.test.ts`

**Interfaces:**
- Produces:
  - `type CanvasSlot = 'primary-image' | 'logo' | 'headline' | 'subtitle' | 'cta' | 'top-text' | 'bottom-text'`
  - `CanvasElementBase.slot?: CanvasSlot`
  - `CanvasDocument.templateId?: string`
  - `findSlotElement(doc: CanvasDocument, slot: CanvasSlot): CanvasElement | undefined`
  - `readSlotTexts(doc: CanvasDocument): Partial<Record<TemplateTextRole, string>>`
  - `reapplyTemplate(doc: CanvasDocument, template: CanvasTemplate, size?: CanvasSize, options?: { texts?: Partial<Record<TemplateTextRole, string>>; createId?: () => string }): CanvasDocument`
  - All are exported from `@/entities/canvas`.

- [ ] **Step 1: Write the failing test** `src/entities/canvas/model/templates/slots.test.ts`

```ts
import { describe, expect, it } from 'vitest'
import { parseCanvasDocument } from '../canvas-document.schema'
import { duplicateCanvasElement, updateCanvasElement } from '../canvas-operations'
import type { CanvasDocument, CanvasImageContent, CanvasImageElement, CanvasTextElement } from '../types'
import { applyTemplate } from './apply-template'
import { getCanvasTemplate } from './built-in-templates'
import { extractTemplateBindings } from './extract-template-bindings'
import { findSlotElement, readSlotTexts, reapplyTemplate } from './slots'

const photo: CanvasImageContent = {
    src: 'https://bucket.s3.amazonaws.com/projects/u/p/v1.png',
    source: { kind: 'project-version', versionId: 'v1' },
    naturalWidth: 2000,
    naturalHeight: 1500,
}
const meme = getCanvasTemplate('meme-classic')!
const caption = getCanvasTemplate('meme-caption')!
const square = { width: 1080, height: 1080 }

const memeDoc = () =>
    applyTemplate(meme, square, {
        images: { 'primary-image': photo },
        texts: { 'top-text': 'Top!', 'bottom-text': 'Bottom!' },
    })

describe('template slots', () => {
    it('applyTemplate marks bound elements and the document', () => {
        const doc = memeDoc()
        expect(doc.templateId).toBe('meme-classic')
        expect(doc.elements.map((element) => element.slot)).toEqual(['primary-image', 'top-text', 'bottom-text'])
        expect(parseCanvasDocument(JSON.parse(JSON.stringify(doc)))).toEqual(doc)
    })

    it('finds slot elements and reads slot texts', () => {
        const doc = memeDoc()
        expect(findSlotElement(doc, 'top-text')?.type).toBe('text')
        expect(readSlotTexts(doc)).toEqual({ 'top-text': 'Top!', 'bottom-text': 'Bottom!' })
    })

    it('reapplyTemplate keeps texts and the photo crop when switching template', () => {
        const doc = memeDoc()
        const photoEl = findSlotElement(doc, 'primary-image') as CanvasImageElement
        const cropped = updateCanvasElement(doc, photoEl.id, { crop: { focusX: 0.3, focusY: 0.5, zoom: 2 } })

        const switched = reapplyTemplate(cropped, caption)
        expect(switched.templateId).toBe('meme-caption')
        // Caption band shows only top text; it keeps the user's words.
        expect((findSlotElement(switched, 'top-text') as CanvasTextElement).text).toBe('Top!')
        expect((findSlotElement(switched, 'primary-image') as CanvasImageElement).crop).toEqual({
            focusX: 0.3,
            focusY: 0.5,
            zoom: 2,
        })
    })

    it('reapplyTemplate changes size and applies text overrides', () => {
        const resized = reapplyTemplate(memeDoc(), meme, { width: 1080, height: 1350 }, { texts: { 'bottom-text': 'New' } })
        expect(resized).toMatchObject({ width: 1080, height: 1350 })
        expect(readSlotTexts(resized)).toEqual({ 'top-text': 'Top!', 'bottom-text': 'New' })
    })

    it('extractTemplateBindings prefers slots over heuristics', () => {
        const doc = memeDoc()
        // Bottom text is made bigger than top text; slots still decide the roles.
        const bottom = findSlotElement(doc, 'bottom-text')!
        const bigger = updateCanvasElement(doc, bottom.id, { fontSize: 300 })
        expect(extractTemplateBindings(bigger).texts).toEqual({ 'top-text': 'Top!', 'bottom-text': 'Bottom!' })
    })

    it('documents without slots still use the heuristics', () => {
        const legacy: CanvasDocument = { ...memeDoc(), templateId: undefined }
        legacy.elements = legacy.elements.map(({ slot: _slot, ...rest }) => rest as typeof rest)
        delete legacy.templateId
        expect(extractTemplateBindings(legacy).images?.['primary-image']?.src).toBe(photo.src)
        expect(parseCanvasDocument(legacy)).not.toBeNull()
    })

    it('a duplicate is not the slot; patches cannot set slots', () => {
        const doc = memeDoc()
        const top = findSlotElement(doc, 'top-text')!
        const duplicated = duplicateCanvasElement(doc, top.id, 'copy')
        expect(duplicated.elements.find((element) => element.id === 'copy')?.slot).toBeUndefined()
        const patched = updateCanvasElement(doc, top.id, { slot: 'cta' } as never)
        expect(patched).toBe(doc)
    })

    it('rejects unknown slots', () => {
        const doc = memeDoc()
        const bad = { ...doc, elements: [{ ...doc.elements[0], slot: 'nope' }] }
        expect(parseCanvasDocument(bad)).toBeNull()
    })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/entities/canvas/model/templates/slots.test.ts`
Expected: FAIL with `Failed to resolve import "./slots"`.

- [ ] **Step 3: Add the types.** In `src/entities/canvas/model/types.ts`, insert before `export interface CanvasElementBase`:

```ts
/** Template placeholder an element fills (see `templates/`). Optional; the editor ignores it. */
export type CanvasSlot = 'primary-image' | 'logo' | 'headline' | 'subtitle' | 'cta' | 'top-text' | 'bottom-text'
```

Add the field as the last one in `CanvasElementBase`:

```ts
    /** Set by templates; tools find their fields through it. Never copied by duplicate. */
    slot?: CanvasSlot
```

Add to `CanvasDocument` after `elements`:

```ts
    /** Template the document was built from (informational). */
    templateId?: string
```

Exclude `slot` from patches. Change `ClearableKeys` usage in `CanvasElementPatch`:

```ts
export type CanvasElementPatch = Partial<Omit<CanvasImageElement, 'id' | 'type' | 'slot' | ClearableKeys>> &
    Partial<Omit<CanvasTextElement, 'id' | 'type' | 'slot' | ClearableKeys>> & {
```

- [ ] **Step 4: Add the schema fields.** In `canvas-document.schema.ts`:
  - Add `slot: z.enum(['primary-image', 'logo', 'headline', 'subtitle', 'cta', 'top-text', 'bottom-text']).optional(),` to `elementBaseShape`.
  - Add `templateId: z.string().min(1).max(100).optional(),` to `canvasDocumentSchema` after `elements`.

- [ ] **Step 5: Make role types derive from slots.** In `templates/types.ts`, replace the two role lines:

```ts
export type TemplateImageRole = Extract<CanvasSlot, 'primary-image' | 'logo'>
export type TemplateTextRole = Exclude<CanvasSlot, TemplateImageRole>
```

Also add `CanvasSlot` to the import from `'../types'`.

- [ ] **Step 6: Duplicates drop the slot.** In `canvas-operations.ts` `duplicateCanvasElement`, replace the copy line:

```ts
    // Deep copy: nested objects (source, crop, text styles) must never be shared between elements.
    // A copy never fills the template slot of its source.
    const { slot: _slot, ...cloned } = structuredClone(source)
    const copy = { ...cloned, id: newId } as CanvasElement
```

- [ ] **Step 7: `applyTemplate` sets slots and `templateId`.** In `apply-template.ts`:
  - In `buildImage`, add `slot: layer.binding.role,` to the `element` literal.
  - In `buildText`, add `...(layer.binding ? { slot: layer.binding.role } : {}),` to the `element` literal after `text,`.
  - In `applyTemplate`'s return, add `templateId: template.id,` after `elements,`.

- [ ] **Step 8: Slot-first bindings.** In `extract-template-bindings.ts`, add this at the start of `extractTemplateBindings`:

```ts
    if (doc.elements.some((element) => element.slot)) {
        const slotted: Required<TemplateBindings> = { images: {}, texts: {} }
        for (const element of doc.elements) {
            if (!element.slot) continue
            if (element.type === 'image' && (element.slot === 'primary-image' || element.slot === 'logo')) {
                slotted.images[element.slot] = toImageContent(element)
            } else if (element.type === 'text' && element.slot !== 'primary-image' && element.slot !== 'logo') {
                slotted.texts[element.slot] = element.text
            }
        }
        return slotted
    }
```

- [ ] **Step 9: Create `templates/slots.ts`.**

```ts
import type { CanvasDocument, CanvasElement, CanvasImageElement, CanvasSize, CanvasSlot } from '../types'
import { applyTemplate } from './apply-template'
import { extractTemplateBindings } from './extract-template-bindings'
import type { CanvasTemplate, TemplateTextRole } from './types'

export function findSlotElement(doc: CanvasDocument, slot: CanvasSlot): CanvasElement | undefined {
    return doc.elements.find((element) => element.slot === slot)
}

export function readSlotTexts(doc: CanvasDocument): Partial<Record<TemplateTextRole, string>> {
    const texts: Partial<Record<TemplateTextRole, string>> = {}
    for (const element of doc.elements) {
        if (element.type === 'text' && element.slot && element.slot !== 'primary-image' && element.slot !== 'logo') {
            texts[element.slot] = element.text
        }
    }
    return texts
}

export interface ReapplyTemplateOptions {
    /** Replaces the bound texts (e.g. a field the current layout omitted). */
    texts?: Partial<Record<TemplateTextRole, string>>
    createId?: () => string
}

/**
 * Lays the document out again with `template` at `size`, keeping its bound content: slot texts,
 * the photo and its crop. Pure; used for template switches and format changes in the tools.
 */
export function reapplyTemplate(
    doc: CanvasDocument,
    template: CanvasTemplate,
    size: CanvasSize = doc,
    { texts, createId }: ReapplyTemplateOptions = {}
): CanvasDocument {
    const bindings = extractTemplateBindings(doc)
    const next = applyTemplate(
        template,
        { width: size.width, height: size.height },
        { images: bindings.images, texts: { ...bindings.texts, ...texts } },
        { createId }
    )
    const crop = (findSlotElement(doc, 'primary-image') as CanvasImageElement | undefined)?.crop
    if (!crop) return next
    return {
        ...next,
        elements: next.elements.map((element) =>
            element.type === 'image' && element.slot === 'primary-image' ? { ...element, crop: { ...crop } } : element
        ),
    }
}
```

Export from `templates/index.ts`:

```ts
export { findSlotElement, readSlotTexts, reapplyTemplate } from './slots'
export type { ReapplyTemplateOptions } from './slots'
```

In `src/entities/canvas/index.ts`, add `findSlotElement, readSlotTexts, reapplyTemplate` to the `./model/templates` export list, `ReapplyTemplateOptions` to its type list, and `CanvasSlot` to the `./model/types` type list.

- [ ] **Step 10: Redesign keeps text slots.** In `normalize-redesign-variant.ts` `normalizeText`, in the unlocked return object after `...carriedTextEffects(sourceText, fontSize),`:

```ts
        ...(sourceText?.slot ? { slot: sourceText.slot } : {}),
```

Append a test at the end of the `describe` in `normalize-redesign-variant.test.ts`:

```ts
    it('keeps template slots of texts and images', () => {
        const slotted = {
            ...source,
            elements: [{ ...image, slot: 'primary-image' as const }, { ...headline, slot: 'headline' as const }],
        }
        const result = normalizeRedesignVariant(rawVariant(), slotted, options)
        expect(result.ok).toBe(true)
        if (!result.ok) return
        expect(result.document.elements.map((element) => element.slot)).toEqual(['primary-image', 'headline'])
    })
```

- [ ] **Step 11: Run the tests and the typecheck.**

Run: `npx vitest run src/entities/canvas && npx tsc --noEmit`
Expected: all PASS, and no tsc output.

- [ ] **Step 12: Checkpoint.** `npx vitest run` passes (previously 126 tests, now more).

---

### Task 2: Creative series accepts texts

**Files:**
- Modify: `src/entities/canvas/model/create-creative-variants.ts`
- Modify: `src/entities/canvas/api/server/contracts/project-canvases.dto.ts`
- Modify: `src/entities/canvas/api/server/use-cases/generate-creative-series.usecase.ts`
- Modify: `src/entities/canvas/api/client/services/canvas.service.ts` (`GenerateCreativeSeriesInput`)
- Test: `src/entities/canvas/model/create-creative-variants.test.ts`, `src/entities/canvas/api/server/use-cases/generate-creative-series.usecase.test.ts`

**Interfaces:**
- Consumes: `TemplateTextRole` (Task 1).
- Produces:
  - `CreateCreativeVariantsInput.texts?: Partial<Record<TemplateTextRole, string>>`, used only with a template.
  - `GenerateCreativeSeriesInput.texts?: { headline?: string; subtitle?: string; cta?: string }` on both the server and client input types.

- [ ] **Step 1: Write the failing tests.** Append to `create-creative-variants.test.ts` inside the `describe`:

```ts
    it('text overrides replace the base texts in template creatives', () => {
        const template = getCanvasTemplate('banner-bold-overlay')!
        const [variant] = createCreativeVariants({
            presets: [getCanvasPreset('x-post')!],
            sourceImage: photo,
            baseDocument: base,
            template,
            texts: { headline: 'Launch day' },
        })
        const texts = variant.document.elements.filter((element) => element.type === 'text') as CanvasTextElement[]
        expect(texts[0].text).toBe('Launch day')
    })
```

Append to `generate-creative-series.usecase.test.ts` inside the `describe`:

```ts
    it('passes headline texts to template creatives', async () => {
        const result = await useCase.execute(
            USER_ID,
            PROJECT_ID,
            input({ presetIds: ['x-post'], templateId: 'thumbnail-big-title', texts: { headline: 'Big news' } })
        )
        const texts = result.canvases[0].document!.elements.filter((element) => element.type === 'text')
        expect(texts.map((element) => (element.type === 'text' ? element.text : ''))).toContain('Big news')
    })
```

- [ ] **Step 2: Run to verify they fail.**

Run: `npx vitest run src/entities/canvas/model/create-creative-variants.test.ts src/entities/canvas/api/server/use-cases/generate-creative-series.usecase.test.ts`
Expected: FAIL. TypeScript/esbuild accepts the unknown key, but the text assertions fail.

- [ ] **Step 3: Implement.** In `create-creative-variants.ts`:
  - Add to the input interface:

```ts
    /** Texts for the template's slots (override the base document's); ignored without a template. */
    texts?: Partial<Record<TemplateTextRole, string>>
```

  - Import `TemplateTextRole` from `'./templates/types'`, and add `texts` to the destructured params.
  - In the template branch, replace `texts: bindings.texts,` with:

```ts
            texts: { ...bindings.texts, ...definedTexts(texts) },
```

  - Add this helper above `createCreativeVariants`:

```ts
/** Drops blank overrides so they never erase a base text. */
function definedTexts(texts: CreateCreativeVariantsInput['texts']): Partial<Record<TemplateTextRole, string>> {
    return Object.fromEntries(Object.entries(texts ?? {}).filter(([, value]) => value && value.trim() !== ''))
}
```

In `project-canvases.dto.ts`, add to `generateCreativeSeriesSchema`:

```ts
    /** Slot texts for template creatives (e.g. the headline typed in the Social formats tool). */
    texts: z
        .object({
            headline: z.string().trim().max(200).optional(),
            subtitle: z.string().trim().max(200).optional(),
            cta: z.string().trim().max(200).optional(),
        })
        .optional(),
```

In `generate-creative-series.usecase.ts`:
  - Add `texts?: { headline?: string; subtitle?: string; cta?: string }` to `GenerateCreativeSeriesInput`.
  - Pass `texts: input.texts,` in the `createCreativeVariants({...})` call.

In `canvas.service.ts` `GenerateCreativeSeriesInput`, add:

```ts
    texts?: { headline?: string; subtitle?: string; cta?: string }
```

- [ ] **Step 4: Run the tests.**

Run: `npx vitest run src/entities/canvas && npx tsc --noEmit`
Expected: PASS, and no tsc output.

---

### Task 3: Shared export, image measuring and the credits modal

**Files:**
- Create: `src/entities/canvas/model/measure-image.ts`
- Modify: `src/entities/canvas/model/use-project-canvas.ts` (use the new module; delete its private `measureImage`)
- Modify: `src/entities/canvas/index.ts`
- Create: `src/features/canvas-editor/model/canvas-file-name.ts` + `canvas-file-name.test.ts`
- Create: `src/features/canvas-editor/model/use-canvas-export.ts`
- Create: `src/features/canvas-editor/ui/insufficient-credits-modal.tsx`
- Modify: `src/features/canvas-editor/index.ts`
- Modify: `src/views/project-canvas-page/ui/project-canvas-page.tsx`

**Interfaces:**
- Produces (from `@/entities/canvas`):
  - `measureImage(src: string): Promise<{ width: number; height: number }>`
  - `loadProjectImageContent(projectId: string, image: ProjectCanvasImageDto): Promise<CanvasImageContent>`
- Produces (from `@/features/canvas-editor`):
  - `canvasFileName(name: string | null | undefined, variant?: 'hd'): string`
  - `useCanvasExport({ projectId, onCharged }): UseCanvasExportResult`
  - `isInsufficientCredits(error: unknown): boolean`
  - `InsufficientCreditsModal({ onClose })`
  - `RedesignDocumentPreview`, `artboardAspect`, `useCanvasHistoryKeyboard`, `CanvasSaveStatusIndicator`, `RangeField` (exported for the tools)

```ts
export interface UseCanvasExportResult {
    pending: 'export-standard' | 'export-hd' | null
    exportStandard(renderer: CanvasRendererApi, name?: string | null): Promise<void>
    exportHd(renderer: CanvasRendererApi, name?: string | null): Promise<void>
    insufficientOpen: boolean
    openInsufficient(): void
    closeInsufficient(): void
}
```

- [ ] **Step 1: Write the failing test** `src/features/canvas-editor/model/canvas-file-name.test.ts`

```ts
import { describe, expect, it } from 'vitest'
import { canvasFileName } from './canvas-file-name'

describe('canvasFileName', () => {
    it('slugs the canvas name', () => {
        expect(canvasFileName('Instagram Story / Reel')).toBe('instagram-story-reel.png')
        expect(canvasFileName('Classic meme · X Post', 'hd')).toBe('classic-meme-x-post-hd.png')
    })

    it('falls back to canvas for empty or symbol-only names', () => {
        expect(canvasFileName(null)).toBe('canvas.png')
        expect(canvasFileName('···', 'hd')).toBe('canvas-hd.png')
    })
})
```

- [ ] **Step 2: Run it.** `npx vitest run src/features/canvas-editor/model/canvas-file-name.test.ts`. Expected: FAIL (module missing).

- [ ] **Step 3: Implement** `canvas-file-name.ts`:

```ts
/** Download name for a canvas PNG: slug of its name (`canvas` when empty), `-hd` for HD. */
export function canvasFileName(name: string | null | undefined, variant?: 'hd'): string {
    const slug = (name ?? '')
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
    return `${slug || 'canvas'}${variant === 'hd' ? '-hd' : ''}.png`
}
```

Run the test. Expected: PASS.

- [ ] **Step 4: Extract `measure-image.ts`** (move `measureImage` out of `use-project-canvas.ts` unchanged):

```ts
import { projectVersionImageUrl, type ProjectCanvasImageDto } from '../api/client/services/canvas.service'
import type { CanvasImageContent } from './types'

/** Natural size of a same-origin image (always the proxy URL, never raw S3). */
export function measureImage(src: string): Promise<{ width: number; height: number }> {
    return new Promise((resolve, reject) => {
        const image = new Image()
        image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight })
        image.onerror = () => reject(new Error(`Could not load image ${src}`))
        image.src = src
    })
}

/** A project image measured through the proxy, ready to place on a canvas. */
export async function loadProjectImageContent(
    projectId: string,
    image: ProjectCanvasImageDto
): Promise<CanvasImageContent> {
    const size = await measureImage(projectVersionImageUrl(projectId, image.versionId))
    return {
        src: image.url,
        source: { kind: 'project-version', versionId: image.versionId },
        naturalWidth: size.width,
        naturalHeight: size.height,
    }
}
```

In `use-project-canvas.ts`:
  - Delete the local `measureImage` and import it from `'./measure-image'`.
  - Replace the body of `loadVersionImage`'s `try` with `return await loadProjectImageContent(projectId, image)`, importing it too.
  - Export both from `src/entities/canvas/index.ts`: `export { loadProjectImageContent, measureImage } from './model/measure-image'`.

- [ ] **Step 5: Create `use-canvas-export.ts`.** Move `downloadBlob`, `toastExportError`, `EXPORT_ERROR_MESSAGE` and `isInsufficientCredits` from `project-canvas-page.tsx`, unchanged:

```ts
'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { chargeCanvasHdExport } from '@/entities/canvas'
import { apiErrorMessage, apiErrorStatus } from '@/shared/api/client/api-error-message'
import { CANVAS_HD_EXPORT_PIXEL_RATIO } from '@/shared/config/canvas-pricing.config'
import { CanvasExportError } from './canvas-export-error'
import { canvasFileName } from './canvas-file-name'
import type { CanvasRendererApi } from './contracts'

const EXPORT_ERROR_MESSAGE: Record<CanvasExportError['reason'], string> = {
    tainted: "An image on the canvas can't be exported. Reload the page and try again.",
    'too-large': 'The canvas is too large to export at this size.',
    failed: 'Export failed. Please try again.',
}

export function isInsufficientCredits(error: unknown): boolean {
    return apiErrorStatus(error) === 400 && apiErrorMessage(error) === 'Insufficient credits'
}

function downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob)
    const anchor = window.document.createElement('a')
    anchor.href = url
    anchor.download = filename
    window.document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    // Revoke after the click has been handled so the download can start.
    setTimeout(() => URL.revokeObjectURL(url), 0)
}

function toastExportError(error: unknown): void {
    if (error instanceof CanvasExportError) {
        toast.error(EXPORT_ERROR_MESSAGE[error.reason])
        return
    }
    console.error('Canvas export failed:', error)
    toast.error(EXPORT_ERROR_MESSAGE.failed)
}

export interface UseCanvasExportOptions {
    projectId: string
    /** Called after a paid HD export was charged (e.g. refresh the balance). */
    onCharged?: () => void
}

export interface UseCanvasExportResult {
    pending: 'export-standard' | 'export-hd' | null
    exportStandard(renderer: CanvasRendererApi, name?: string | null): Promise<void>
    exportHd(renderer: CanvasRendererApi, name?: string | null): Promise<void>
    insufficientOpen: boolean
    openInsufficient(): void
    closeInsufficient(): void
}

/** PNG and paid HD export of any rendered canvas (editor viewport or preview). */
export function useCanvasExport({ projectId, onCharged }: UseCanvasExportOptions): UseCanvasExportResult {
    const [pending, setPending] = useState<UseCanvasExportResult['pending']>(null)
    const [insufficientOpen, setInsufficientOpen] = useState(false)

    const exportStandard = async (renderer: CanvasRendererApi, name?: string | null) => {
        setPending('export-standard')
        try {
            downloadBlob(await renderer.exportPng({ pixelRatio: 1 }), canvasFileName(name))
        } catch (exportError) {
            toastExportError(exportError)
        } finally {
            setPending(null)
        }
    }

    const exportHd = async (renderer: CanvasRendererApi, name?: string | null) => {
        setPending('export-hd')
        try {
            // Render first so a failed render never charges.
            let blob: Blob
            try {
                blob = await renderer.exportPng({ pixelRatio: CANVAS_HD_EXPORT_PIXEL_RATIO })
            } catch (exportError) {
                toastExportError(exportError)
                return
            }
            // Client-trust gating: the HD PNG is rendered in the browser; the server only charges for it.
            try {
                await chargeCanvasHdExport(projectId)
            } catch (chargeError) {
                if (isInsufficientCredits(chargeError)) setInsufficientOpen(true)
                else toast.error(apiErrorMessage(chargeError) ?? 'HD export failed')
                return
            }
            downloadBlob(blob, canvasFileName(name, 'hd'))
            onCharged?.()
        } finally {
            setPending(null)
        }
    }

    return {
        pending,
        exportStandard,
        exportHd,
        insufficientOpen,
        openInsufficient: () => setInsufficientOpen(true),
        closeInsufficient: () => setInsufficientOpen(false),
    }
}
```

- [ ] **Step 6: Move the modal.** Cut the `InsufficientCreditsModal` function from `project-canvas-page.tsx` into `src/features/canvas-editor/ui/insufficient-credits-modal.tsx`.
  - Keep the markup and `data-testid="canvas-insufficient-modal"` identical.
  - Add `'use client'`, `import Link from 'next/link'`, and prefix the function with `export`.

- [ ] **Step 7: Export from `src/features/canvas-editor/index.ts`:**

```ts
export { useCanvasExport, isInsufficientCredits } from './model/use-canvas-export'
export type { UseCanvasExportResult } from './model/use-canvas-export'
export { canvasFileName } from './model/canvas-file-name'
export { useCanvasHistoryKeyboard } from './model/use-canvas-history-keyboard'
export { InsufficientCreditsModal } from './ui/insufficient-credits-modal'
export { artboardAspect, RedesignDocumentPreview } from './ui/redesign/redesign-document-preview'
export { CanvasSaveStatusIndicator } from './ui/toolbar/canvas-save-status'
export { RangeField } from './ui/inspector/inspector-fields'
```

- [ ] **Step 8: Refactor `project-canvas-page.tsx` to use the hook.**
  - Delete the moved helpers and the local `exportStandard`, `exportHd` and `insufficientOpen` state.
  - Import `useCanvasExport`, `isInsufficientCredits` and `InsufficientCreditsModal` from `@/features/canvas-editor`.
  - After `useCreditBalance()`:

```ts
    const exporter = useCanvasExport({ projectId, onCharged: () => void refreshBalance() })
    const [removing, setRemoving] = useState(false)
    const pending: CanvasPendingAction = exporter.pending ?? (removing ? 'remove-background' : null)
    const activeName = canvases.find((canvas) => canvas.id === activeCanvasId)?.name ?? null
```

  - In `removeBackground`, replace `setPending('remove-background')` with `setRemoving(true)`, `setPending(null)` with `setRemoving(false)`, and `setInsufficientOpen(true)` with `exporter.openInsufficient()`. Do the same `openInsufficient` replacement in `generateRedesign` and `generateSeries`.
  - In `services`, use:

```ts
        exportStandard: (renderer) => exporter.exportStandard(renderer, activeName),
        exportHd: (renderer) => exporter.exportHd(renderer, activeName),
```

  - Render `{exporter.insufficientOpen && <InsufficientCreditsModal onClose={exporter.closeInsufficient} />}`.
  - Remove the now-unused imports (`CanvasExportError`, `chargeCanvasHdExport`, `CANVAS_HD_EXPORT_PIXEL_RATIO` only if unused — `hdPixelRatio` still uses it, so keep that one).

- [ ] **Step 9: Verify.**

Run: `npx tsc --noEmit && npx vitest run`
Expected: PASS.

Run: `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/canvas-workspace.spec.ts --workers=2`
Expected: all pass. The HD insufficient-credits and export tests exercise the moved code. The download test (if any) may now expect a `main.png` file name: update its assertion to the slug of the canvas name.

---

### Task 4: Slim down the canvas editor

**Files:**
- Modify: `src/features/canvas-editor/ui/toolbar/canvas-toolbar.tsx`
- Modify: `src/features/canvas-editor/ui/canvas-workspace.tsx`
- Modify: `src/features/canvas-editor/model/contracts.ts`, `src/features/canvas-editor/index.ts`
- Modify: `src/features/canvas-editor/ui/inspector/text-panel.tsx`
- Modify: `src/views/project-canvas-page/ui/project-canvas-page.tsx`
- Delete: `src/features/canvas-editor/ui/templates/template-gallery-panel.tsx`, `src/features/canvas-editor/ui/series/creative-series-panel.tsx`
- Delete: `tests/e2e/specs/canvas-series.spec.ts` (Task 7 replaces it)
- Test: `tests/e2e/specs/canvas-workspace.spec.ts`

**Interfaces:**
- Produces:
  - `CanvasToolbarProps` without `onTemplates`, `onSeries`, `canRemoveBackground` and `onRemoveBackground`.
  - `CanvasWorkspaceServices` without `seriesCostPerFormat` and `generateSeries`.
  - `CanvasSeriesRequest` and `CanvasSeriesOutcome` are removed from canvas-editor (Task 7 defines its own in social-tools).

- [ ] **Step 1: Write the failing e2e.** Add to the `Canvas workspace` describe in `canvas-workspace.spec.ts`:

```ts
    test('the editor toolbar keeps only editing actions', async ({ page }) => {
        const { projectId } = await openCanvas(page)
        await page.goto(`/editor/${projectId}/canvas`)
        await expect(stage(page)).toHaveAttribute('data-element-count', '1')

        const toolbar = page.getByRole('toolbar', { name: 'Canvas tools' })
        for (const testId of ['canvas-add-text', 'canvas-undo', 'canvas-redo', 'canvas-redesign', 'canvas-export-standard', 'canvas-export-hd']) {
            await expect(toolbar.locator(`[data-testid="${testId}"]`)).toBeVisible()
        }
        for (const testId of ['canvas-templates', 'canvas-series', 'canvas-remove-background']) {
            await expect(toolbar.locator(`[data-testid="${testId}"]`)).toHaveCount(0)
        }
    })
```

- [ ] **Step 2: Run it.** `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/canvas-workspace.spec.ts -g "editing actions"`. Expected: FAIL (canvas-templates is visible).

- [ ] **Step 3: Toolbar.** In `canvas-toolbar.tsx`:
  - Remove the Templates `Button`, the `{onSeries ? <PremiumActionButton label="Series" …/> : null}` block and the "Remove background" `PremiumActionButton`.
  - Remove the props `canRemoveBackground`, `onRemoveBackground`, `onTemplates` and `onSeries` from the interface and destructuring.
  - Remove the unused icons `Eraser`, `GalleryHorizontalEnd` and `LayoutTemplate`.
  - Keep `[contain:inline-size]`.

- [ ] **Step 4: Workspace.** In `canvas-workspace.tsx`:
  - Delete the `templatesOpen` and `seriesOpen` state, `handleApplyTemplate`, the `TemplateGalleryPanel` and `CreativeSeriesPanel` elements, and their imports.
  - Remove `canRemoveBackground`, `onRemoveBackground`, `onTemplates` and `onSeries` from `<CanvasToolbar>`.
  - Keep `handleRemoveBackground`; it is still passed to `CanvasInspector`.
  - Delete the two component files listed above.

- [ ] **Step 5: Contracts.** In `contracts.ts`:
  - Delete `CanvasSeriesRequest` and `CanvasSeriesOutcome`.
  - Delete `seriesCostPerFormat` and `generateSeries` from `CanvasWorkspaceServices`.
  - Remove those two names from the `index.ts` type exports.

- [ ] **Step 6: Page.** In `project-canvas-page.tsx`:
  - Delete the `generateSeries` callback.
  - Delete `seriesCostPerFormat`/`generateSeries` from `services`.
  - Delete the `generateCreativeSeries`, `CanvasSeriesOutcome`, `CanvasSeriesRequest` and `CANVAS_SERIES_COST_PER_FORMAT_CREDITS` imports.
  - Keep `appendCanvases` only if it is still used; otherwise drop it from the destructuring.

- [ ] **Step 7: Effects collapsed.** In `text-panel.tsx`, wrap the `<InspectorSection title="Effects">` children in the shared `Collapsible`:

```tsx
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/shared/ui/collapsible'
// ...
    const [effectsOpen, setEffectsOpen] = useState(!!(stroke || shadow || background))
// replace <InspectorSection title="Effects"> ... </InspectorSection> with:
            <InspectorSection title="Effects">
                <Collapsible open={effectsOpen} onOpenChange={setEffectsOpen}>
                    <CollapsibleTrigger
                        className="flex w-full items-center justify-between text-sm text-muted-foreground hover:text-foreground"
                        data-testid="canvas-text-effects-toggle"
                    >
                        Outline, shadow, plate
                        <ChevronDown className={cn('size-4 transition-transform', effectsOpen && 'rotate-180')} aria-hidden />
                    </CollapsibleTrigger>
                    <CollapsibleContent className="flex flex-col gap-3 pt-3">
                        {/* the three existing <StyleToggle> blocks, unchanged */}
                    </CollapsibleContent>
                </Collapsible>
            </InspectorSection>
```

The section opens automatically when the element already has an effect, because the panel is keyed by element id.

- [ ] **Step 8: Delete** `tests/e2e/specs/canvas-series.spec.ts`.

- [ ] **Step 9: Verify.**

Run: `npx tsc --noEmit && npx vitest run && npx eslint src/features/canvas-editor src/views/project-canvas-page`
Expected: PASS; lint has 0 errors.

Run: `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/canvas-workspace.spec.ts tests/e2e/specs/canvas-redesign.spec.ts --workers=2`
Expected: all pass.

---

### Task 5: Tool definitions, start screen, sidebar

**Files:**
- Create: `src/features/social-tools/model/social-tools.ts` + `social-tools.test.ts`
- Create: `src/features/social-tools/model/build-tool-start-document.ts` + `build-tool-start-document.test.ts`
- Create: `src/features/social-tools/model/use-start-tool-session.ts`
- Create: `src/features/social-tools/index.ts`
- Modify: `src/features/photo-editor/ui/project-session-list.tsx` (optional `onOpen`)
- Create: `src/views/social-tool-start-page/ui/social-tool-start-page.tsx`, `src/views/social-tool-start-page/index.ts`
- Create: `src/app/(app)/(contained)/tools/[tool]/page.tsx`
- Modify: `src/widgets/sidebar/ui/variants/variant-01.tsx`
- Test: `tests/e2e/specs/sidebar-navigation.spec.ts`

**Interfaces:**
- Consumes: `applyTemplate`, `getCanvasTemplate`, `getCanvasPreset`, `loadProjectImageContent`, `listProjectCanvases`, `createProjectCanvas` (all from `@/entities/canvas`, Tasks 1 and 3). `createProjectCanvas` and `listProjectCanvases` must be exported from `src/entities/canvas/index.ts`; add them to the service export list if missing.
- Produces:

```ts
export type SocialToolId = 'meme' | 'thumbnail' | 'banner' | 'formats'
export type TemplateToolId = Exclude<SocialToolId, 'formats'>
export interface SocialToolField { slot: TemplateTextRole; label: string; placeholder: string; multiline?: boolean }
export interface TemplateToolDefinition {
    id: TemplateToolId; title: string; description: string; category: CanvasTemplateCategory
    defaultTemplateId: string; presetIds: string[]; fields: SocialToolField[]
    /** Text slot whose fill colour the form offers (thumbnail title). */
    colorSlot?: TemplateTextRole
}
export interface FormatsToolDefinition { id: 'formats'; title: string; description: string }
export type SocialToolDefinition = TemplateToolDefinition | FormatsToolDefinition
export const SOCIAL_TOOLS: readonly SocialToolDefinition[]
export function getSocialTool(id: string): SocialToolDefinition | undefined
export function isTemplateTool(tool: SocialToolDefinition): tool is TemplateToolDefinition
export function toolHref(tool: SocialToolId, projectId?: string, canvasId?: string): string
export class ToolStartError extends Error {}
export function buildToolStartDocument(tool: TemplateToolDefinition, photo: CanvasImageContent): CanvasDocument
export function useStartToolSession(toolId: SocialToolId): { start(projectId: string): Promise<void>; pending: boolean }
```

- [ ] **Step 1: Write the failing unit tests.**

`src/features/social-tools/model/social-tools.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { getCanvasPreset, getCanvasTemplate, getCanvasTemplates } from '@/entities/canvas'
import { getSocialTool, isTemplateTool, SOCIAL_TOOLS, toolHref } from './social-tools'

describe('social tools', () => {
    it('are the four sidebar tools', () => {
        expect(SOCIAL_TOOLS.map((tool) => tool.id)).toEqual(['meme', 'thumbnail', 'banner', 'formats'])
        expect(getSocialTool('nope')).toBeUndefined()
    })

    it('reference existing templates, presets and slots', () => {
        for (const tool of SOCIAL_TOOLS.filter(isTemplateTool)) {
            const template = getCanvasTemplate(tool.defaultTemplateId)
            expect(template?.category, tool.id).toBe(tool.category)
            expect(tool.presetIds.length, tool.id).toBeGreaterThan(0)
            for (const id of tool.presetIds) expect(getCanvasPreset(id), `${tool.id}:${id}`).toBeDefined()

            const slots = new Set(
                getCanvasTemplates()
                    .filter((candidate) => candidate.category === tool.category)
                    .flatMap((candidate) => Object.values(candidate.layouts))
                    .flatMap((layout) => layout?.layers ?? [])
                    .flatMap((layer) => (layer.kind === 'text' && layer.binding ? [layer.binding.role] : []))
            )
            for (const field of tool.fields) expect(slots.has(field.slot), `${tool.id}:${field.slot}`).toBe(true)
        }
    })

    it('builds tool URLs', () => {
        expect(toolHref('meme')).toBe('/tools/meme')
        expect(toolHref('banner', 'p1', 'c1')).toBe('/tools/banner/p1?canvas=c1')
    })
})
```

`src/features/social-tools/model/build-tool-start-document.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { findSlotElement, parseCanvasDocument } from '@/entities/canvas'
import { buildToolStartDocument } from './build-tool-start-document'
import { getSocialTool, isTemplateTool } from './social-tools'

const photo = {
    src: 'https://bucket.s3.amazonaws.com/projects/u/p/v1.png',
    source: { kind: 'project-version' as const, versionId: 'v1' },
    naturalWidth: 1600,
    naturalHeight: 1200,
}

describe('buildToolStartDocument', () => {
    it('creates the default template at the default format with the photo', () => {
        const meme = getSocialTool('meme')!
        if (!isTemplateTool(meme)) throw new Error('meme is a template tool')
        const doc = buildToolStartDocument(meme, photo)
        expect(doc).toMatchObject({ width: 1080, height: 1080, templateId: 'meme-classic' })
        expect(findSlotElement(doc, 'primary-image')).toMatchObject({ src: photo.src })
        expect(parseCanvasDocument(doc)).not.toBeNull()
    })
})
```

- [ ] **Step 2: Run them.** `npx vitest run src/features/social-tools`. Expected: FAIL (modules missing).

- [ ] **Step 3: Implement `social-tools.ts`:**

```ts
import type { CanvasTemplateCategory, TemplateTextRole } from '@/entities/canvas'

export type SocialToolId = 'meme' | 'thumbnail' | 'banner' | 'formats'
export type TemplateToolId = Exclude<SocialToolId, 'formats'>

export interface SocialToolField {
    slot: TemplateTextRole
    label: string
    placeholder: string
    multiline?: boolean
}

/** A tool that edits one template-built canvas through a form. */
export interface TemplateToolDefinition {
    id: TemplateToolId
    title: string
    description: string
    category: CanvasTemplateCategory
    defaultTemplateId: string
    /** Formats the user can pick; the first is the default. */
    presetIds: string[]
    fields: SocialToolField[]
    /** Text slot whose fill colour the form offers. */
    colorSlot?: TemplateTextRole
}

export interface FormatsToolDefinition {
    id: 'formats'
    title: string
    description: string
}

export type SocialToolDefinition = TemplateToolDefinition | FormatsToolDefinition

/** The sidebar's Social tools, in menu order. Screens are generated from these definitions. */
export const SOCIAL_TOOLS: readonly SocialToolDefinition[] = [
    {
        id: 'meme',
        title: 'Meme generator',
        description: 'Add top and bottom captions to a photo.',
        category: 'meme',
        defaultTemplateId: 'meme-classic',
        presetIds: ['instagram-post', 'instagram-portrait'],
        fields: [
            { slot: 'top-text', label: 'Top text', placeholder: 'When the build passes' },
            { slot: 'bottom-text', label: 'Bottom text', placeholder: 'On the first try' },
        ],
    },
    {
        id: 'thumbnail',
        title: 'Thumbnail maker',
        description: 'A bold YouTube thumbnail with a big title.',
        category: 'thumbnail',
        defaultTemplateId: 'thumbnail-big-title',
        presetIds: ['youtube-thumbnail'],
        fields: [
            { slot: 'headline', label: 'Title', placeholder: 'You won’t believe this' },
            { slot: 'subtitle', label: 'Tag', placeholder: 'New' },
        ],
        colorSlot: 'headline',
    },
    {
        id: 'banner',
        title: 'Banner maker',
        description: 'Posts and banners with a headline and a call to action.',
        category: 'banner',
        defaultTemplateId: 'banner-bold-overlay',
        presetIds: ['linkedin-post', 'x-post', 'instagram-post', 'instagram-portrait', 'instagram-story'],
        fields: [
            { slot: 'headline', label: 'Headline', placeholder: 'Your headline here', multiline: true },
            { slot: 'subtitle', label: 'Subtitle', placeholder: 'A short supporting line' },
            { slot: 'cta', label: 'Call to action', placeholder: 'Learn more' },
        ],
    },
    {
        id: 'formats',
        title: 'Social formats',
        description: 'One photo, a creative for every platform format.',
    },
]

export function getSocialTool(id: string): SocialToolDefinition | undefined {
    return SOCIAL_TOOLS.find((tool) => tool.id === id)
}

export function isTemplateTool(tool: SocialToolDefinition): tool is TemplateToolDefinition {
    return tool.id !== 'formats'
}

export function toolHref(tool: SocialToolId, projectId?: string, canvasId?: string): string {
    if (!projectId) return `/tools/${tool}`
    return canvasId ? `/tools/${tool}/${projectId}?canvas=${canvasId}` : `/tools/${tool}/${projectId}`
}
```

- [ ] **Step 4: Implement `build-tool-start-document.ts`:**

```ts
import {
    applyTemplate,
    getCanvasPreset,
    getCanvasTemplate,
    type CanvasDocument,
    type CanvasImageContent,
} from '@/entities/canvas'
import type { TemplateToolDefinition } from './social-tools'

/** Shown to the user as-is (toast). */
export class ToolStartError extends Error {}

/** The first document of a tool session: default template, default format, the project photo. */
export function buildToolStartDocument(tool: TemplateToolDefinition, photo: CanvasImageContent): CanvasDocument {
    const template = getCanvasTemplate(tool.defaultTemplateId)
    const preset = getCanvasPreset(tool.presetIds[0])
    if (!template || !preset) throw new ToolStartError(`${tool.title} is not available`)
    return applyTemplate(template, preset, { images: { 'primary-image': photo } })
}
```

Run `npx vitest run src/features/social-tools`. Expected: PASS.

- [ ] **Step 5: Implement `use-start-tool-session.ts`:**

```ts
'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { createProjectCanvas, listProjectCanvases, loadProjectImageContent } from '@/entities/canvas'
import { apiErrorMessage } from '@/shared/api/client/api-error-message'
import { buildToolStartDocument, ToolStartError } from './build-tool-start-document'
import { getSocialTool, isTemplateTool, toolHref, type SocialToolId } from './social-tools'

/**
 * Opens a tool on a project. Template tools first create their own canvas (default template with
 * the project's latest photo), so the tool never overwrites an existing design.
 */
export function useStartToolSession(toolId: SocialToolId) {
    const router = useRouter()
    const [pending, setPending] = useState(false)
    // A second click while starting must not create a second canvas.
    const runningRef = useRef(false)

    const start = async (projectId: string) => {
        const tool = getSocialTool(toolId)
        if (!tool || runningRef.current) return
        if (!isTemplateTool(tool)) {
            router.push(toolHref(toolId, projectId))
            return
        }
        runningRef.current = true
        setPending(true)
        try {
            const { baseImage } = await listProjectCanvases(projectId)
            if (!baseImage) throw new ToolStartError('This project has no image yet')
            let photo
            try {
                photo = await loadProjectImageContent(projectId, baseImage)
            } catch {
                throw new ToolStartError('Could not load the project image')
            }
            const canvas = await createProjectCanvas(projectId, {
                name: tool.title.replace(/ (generator|maker)$/, ''),
                document: buildToolStartDocument(tool, photo),
            })
            router.push(toolHref(toolId, projectId, canvas.id))
        } catch (error) {
            toast.error(error instanceof ToolStartError ? error.message : (apiErrorMessage(error) ?? 'Could not start'))
            runningRef.current = false
            setPending(false)
        }
    }

    return { start, pending }
}
```

- [ ] **Step 6: Add the `onOpen` prop to `ProjectSessionList`** (`src/features/photo-editor/ui/project-session-list.tsx`).

Add to `ProjectSessionListProps`:

```ts
    /** Handles opening a project instead of navigating to `hrefFor` (e.g. start a tool session first). */
    onOpen?: (projectId: string) => void
```

Destructure `onOpen`. On the `<Link>` add:

```tsx
                            onClick={
                                onOpen
                                    ? (event) => {
                                          event.preventDefault()
                                          onOpen(project.id)
                                      }
                                    : undefined
                            }
```

- [ ] **Step 7: Create `src/features/social-tools/index.ts`:**

```ts
export {
    getSocialTool,
    isTemplateTool,
    SOCIAL_TOOLS,
    toolHref,
} from './model/social-tools'
export type {
    FormatsToolDefinition,
    SocialToolDefinition,
    SocialToolField,
    SocialToolId,
    TemplateToolDefinition,
    TemplateToolId,
} from './model/social-tools'
export { buildToolStartDocument, ToolStartError } from './model/build-tool-start-document'
export { useStartToolSession } from './model/use-start-tool-session'
```

- [ ] **Step 8: Start page view** `src/views/social-tool-start-page/ui/social-tool-start-page.tsx`:

```tsx
'use client'

import { ProjectSessionList, UploadDropzone } from '@/features/photo-editor'
import { useStartToolSession, type SocialToolDefinition } from '@/features/social-tools'

export function SocialToolStartPage({ tool }: { tool: SocialToolDefinition }) {
    const session = useStartToolSession(tool.id)

    return (
        <main className="container mx-auto space-y-12 p-4 md:p-8" data-testid="social-tool-start" data-tool={tool.id}>
            <div className="mx-auto w-full max-w-xl space-y-8">
                <div className="space-y-2 text-center">
                    <h1 className="text-3xl font-semibold text-balance">{tool.title}</h1>
                    <p className="text-muted-foreground">{tool.description}</p>
                </div>
                <UploadDropzone onUploaded={(projectId) => void session.start(projectId)} />
                {session.pending ? (
                    <p className="text-center text-sm text-muted-foreground" role="status">
                        Preparing your design…
                    </p>
                ) : null}
            </div>
            <ProjectSessionList
                title="Or use one of your photos"
                emptyText="No photos yet"
                onOpen={(projectId) => void session.start(projectId)}
            />
        </main>
    )
}
```

`src/views/social-tool-start-page/index.ts`: `export { SocialToolStartPage } from './ui/social-tool-start-page'`.

- [ ] **Step 9: Route** `src/app/(app)/(contained)/tools/[tool]/page.tsx`:

```tsx
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getSocialTool } from '@/features/social-tools'
import { SocialToolStartPage } from '@/views/social-tool-start-page'

type PageProps = { params: Promise<{ tool: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const tool = getSocialTool((await params).tool)
    return { title: tool?.title ?? 'Tools' }
}

export default async function SocialToolStartRoutePage({ params }: PageProps) {
    const tool = getSocialTool((await params).tool)
    if (!tool) notFound()
    return <SocialToolStartPage tool={tool} />
}
```

`@/features/social-tools` is imported from a server component. Its `index.ts` re-exports a `'use client'` hook, which is allowed (the client boundary is inside that module). If Next complains, import `getSocialTool` from `@/features/social-tools/model/social-tools` in this file only.

- [ ] **Step 10: Sidebar.** In `variant-01.tsx`:
  - Rename the Canvas item title to `'Editor'`. Keep `url`, `testId: 'nav-canvas'` and `isActive`.
  - Add a group after Create:

```ts
    {
        label: 'Social tools',
        items: [
            { title: 'Meme generator', url: '/tools/meme', icon: Laugh, testId: 'nav-tool-meme' },
            { title: 'Thumbnail maker', url: '/tools/thumbnail', icon: MonitorPlay, testId: 'nav-tool-thumbnail' },
            { title: 'Banner maker', url: '/tools/banner', icon: RectangleHorizontal, testId: 'nav-tool-banner' },
            { title: 'Social formats', url: '/tools/formats', icon: GalleryHorizontalEnd, testId: 'nav-tool-formats' },
        ],
    },
```

  Import `Laugh, MonitorPlay, RectangleHorizontal, GalleryHorizontalEnd` from `lucide-react`. The default `matchesUrl` covers `/tools/meme/...`.

- [ ] **Step 11: Update `tests/e2e/specs/sidebar-navigation.spec.ts`.**
  - In "menu is split…", use the labels `['Create', 'Social tools', 'Library', 'Account']` and expect `nav-canvas` to have text `'Editor'`.
  - Add:

```ts
    test('Social tools open their start screens and stay highlighted', async ({ page }) => {
        await signIn(page)
        for (const tool of ['meme', 'thumbnail', 'banner', 'formats']) {
            await page.locator(`[data-testid="nav-tool-${tool}"]`).click()
            await page.waitForURL(new RegExp(`/tools/${tool}$`))
            await expect(page.locator(`[data-testid="social-tool-start"][data-tool="${tool}"]`)).toBeVisible()
            await expect(page.locator(`[data-testid="nav-tool-${tool}"]`)).toHaveAttribute('data-active', 'true')
        }
    })
```

- [ ] **Step 12: Verify.**

Run: `npx tsc --noEmit && npx vitest run && npx eslint src/features/social-tools src/views/social-tool-start-page src/widgets/sidebar "src/app/(app)/(contained)/tools"`
Expected: PASS; lint has 0 errors.

Run: `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/sidebar-navigation.spec.ts`
Expected: all pass.

---

### Task 6: Template tool page (meme, thumbnail, banner)

**Files:**
- Create: `src/features/social-tools/model/template-tool-actions.ts` + `template-tool-actions.test.ts`
- Create: `src/features/social-tools/ui/template-picker.tsx`
- Create: `src/features/social-tools/ui/photo-controls.tsx`
- Create: `src/features/social-tools/ui/template-tool-form.tsx`
- Modify: `src/features/social-tools/index.ts`
- Create: `src/views/social-tool-page/ui/social-tool-frame.tsx`
- Create: `src/views/social-tool-page/ui/template-tool-page.tsx`
- Create: `src/views/social-tool-page/index.ts`
- Create: `src/app/(app)/tools/[tool]/[projectId]/page.tsx`
- Test: `tests/e2e/specs/social-tools.spec.ts`

**Interfaces:**
- Consumes:
  - `useProjectCanvas(projectId, { initialCanvasId })` → `{ status, error, document, saveStatus, actions, history, images, loadVersionImage, activeCanvasId, canvases }`
  - `reapplyTemplate`, `findSlotElement`, `getCanvasTemplate`, `getCanvasTemplates`, `getCanvasPreset`, `getImageReplacePatch`, `zoomImageCrop`, `clampImageCrop`, `resolveImageCrop`, `findCanvasPresetBySize`
  - `useCanvasExport`, `InsufficientCreditsModal`, `RedesignDocumentPreview`, `artboardAspect`, `useCanvasHistoryKeyboard`, `CanvasSaveStatusIndicator`, `RangeField`
- Produces (pure; `template-tool-actions.ts`):

```ts
export function currentTemplate(doc: CanvasDocument, tool: TemplateToolDefinition): CanvasTemplate
export function isToolDocument(doc: CanvasDocument, tool: TemplateToolDefinition): boolean
export type TextChange = { kind: 'patch'; elementId: string; text: string } | { kind: 'document'; document: CanvasDocument }
export function planTextChange(doc: CanvasDocument, tool: TemplateToolDefinition, slot: TemplateTextRole, text: string): TextChange
export function withFocus(element: CanvasImageElement, axis: 'x' | 'y', value: number): CanvasImageCrop
```

- [ ] **Step 1: Write the failing unit test** `template-tool-actions.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { applyTemplate, findSlotElement, getCanvasTemplate, type CanvasImageElement } from '@/entities/canvas'
import { getSocialTool, type TemplateToolDefinition } from './social-tools'
import { currentTemplate, isToolDocument, planTextChange, withFocus } from './template-tool-actions'

const photo = {
    src: 'https://bucket.s3.amazonaws.com/projects/u/p/v1.png',
    source: { kind: 'project-version' as const, versionId: 'v1' },
    naturalWidth: 3000,
    naturalHeight: 1000,
}
const banner = getSocialTool('banner') as TemplateToolDefinition
const meme = getSocialTool('meme') as TemplateToolDefinition
const bannerDoc = () =>
    applyTemplate(getCanvasTemplate('banner-bold-overlay')!, { width: 1200, height: 627 }, { images: { 'primary-image': photo } })

describe('template tool actions', () => {
    it('recognises its own documents', () => {
        expect(isToolDocument(bannerDoc(), banner)).toBe(true)
        expect(isToolDocument(bannerDoc(), meme)).toBe(false)
        expect(currentTemplate(bannerDoc(), banner).id).toBe('banner-bold-overlay')
    })

    it('patches a visible slot text in place', () => {
        const doc = bannerDoc()
        const change = planTextChange(doc, banner, 'headline', 'Launch')
        expect(change).toEqual({ kind: 'patch', elementId: findSlotElement(doc, 'headline')!.id, text: 'Launch' })
    })

    it('re-lays out when an omitted optional slot gets text', () => {
        const doc = bannerDoc()
        expect(findSlotElement(doc, 'subtitle')).toBeUndefined()
        const change = planTextChange(doc, banner, 'subtitle', 'Now open')
        expect(change.kind).toBe('document')
        if (change.kind !== 'document') return
        expect(findSlotElement(change.document, 'subtitle')).toMatchObject({ text: 'Now open' })
    })

    it('moves the photo focus on one axis within bounds', () => {
        const image = findSlotElement(bannerDoc(), 'primary-image') as CanvasImageElement
        expect(withFocus(image, 'x', 0).focusX).toBeGreaterThanOrEqual(0)
        expect(withFocus(image, 'x', 1).focusX).toBeLessThanOrEqual(1)
        expect(withFocus(image, 'x', 0.2).focusY).toBeCloseTo(0.5, 6)
    })
})
```

- [ ] **Step 2: Run it.** `npx vitest run src/features/social-tools/model/template-tool-actions.test.ts`. Expected: FAIL (module missing).

- [ ] **Step 3: Implement `template-tool-actions.ts`:**

```ts
import {
    clampImageCrop,
    findSlotElement,
    getCanvasTemplate,
    reapplyTemplate,
    resolveImageCrop,
    type CanvasDocument,
    type CanvasImageCrop,
    type CanvasImageElement,
    type CanvasTemplate,
    type TemplateTextRole,
} from '@/entities/canvas'
import type { TemplateToolDefinition } from './social-tools'

/** The document's template when it belongs to this tool, otherwise the tool's default. */
export function currentTemplate(doc: CanvasDocument, tool: TemplateToolDefinition): CanvasTemplate {
    const template = doc.templateId ? getCanvasTemplate(doc.templateId) : undefined
    if (template && template.category === tool.category) return template
    return getCanvasTemplate(tool.defaultTemplateId)!
}

/** True when the document was built from one of this tool's templates. */
export function isToolDocument(doc: CanvasDocument, tool: TemplateToolDefinition): boolean {
    const template = doc.templateId ? getCanvasTemplate(doc.templateId) : undefined
    return template?.category === tool.category && doc.elements.some((element) => element.slot)
}

export type TextChange =
    | { kind: 'patch'; elementId: string; text: string }
    | { kind: 'document'; document: CanvasDocument }

/**
 * A field edit: patch the slot's text when it is on the canvas (typing coalesces into one undo
 * step); otherwise re-lay out the template so the omitted optional layer appears.
 */
export function planTextChange(
    doc: CanvasDocument,
    tool: TemplateToolDefinition,
    slot: TemplateTextRole,
    text: string
): TextChange {
    const element = findSlotElement(doc, slot)
    if (element?.type === 'text') return { kind: 'patch', elementId: element.id, text }
    return { kind: 'document', document: reapplyTemplate(doc, currentTemplate(doc, tool), doc, { texts: { [slot]: text } }) }
}

/** Crop with the focus moved on one axis (0–1), clamped so the photo still covers its frame. */
export function withFocus(element: CanvasImageElement, axis: 'x' | 'y', value: number): CanvasImageCrop {
    const crop = resolveImageCrop(element)
    const next = axis === 'x' ? { ...crop, focusX: value } : { ...crop, focusY: value }
    return clampImageCrop({ width: element.naturalWidth, height: element.naturalHeight }, element, next)
}
```

Run the test. Expected: PASS.

- [ ] **Step 4: `ui/template-picker.tsx`:**

```tsx
'use client'

import { useMemo } from 'react'
import {
    getCanvasTemplates,
    reapplyTemplate,
    type CanvasDocument,
    type CanvasImageElement,
    type CanvasTemplate,
} from '@/entities/canvas'
import { artboardAspect, RedesignDocumentPreview } from '@/features/canvas-editor'
import { cn } from '@/shared/lib/css/utils'
import type { TemplateToolDefinition } from '../model/social-tools'

interface TemplatePickerProps {
    tool: TemplateToolDefinition
    document: CanvasDocument
    resolveImageSrc: (element: CanvasImageElement) => string
    onPick: (template: CanvasTemplate) => void
}

/** The tool's templates, each previewed with the current photo and texts. */
export function TemplatePicker({ tool, document, resolveImageSrc, onPick }: TemplatePickerProps) {
    const cards = useMemo(
        () =>
            getCanvasTemplates()
                .filter((template) => template.category === tool.category)
                .map((template) => ({ template, preview: reapplyTemplate(document, template) })),
        [tool.category, document]
    )

    return (
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Template">
            {cards.map(({ template, preview }) => {
                const selected = template.id === document.templateId
                return (
                    <button
                        key={template.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        data-testid={`social-tool-template-${template.id}`}
                        onClick={() => !selected && onPick(template)}
                        className={cn(
                            'flex flex-col overflow-hidden rounded-lg border text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                            selected ? 'border-primary ring-2 ring-primary/30' : 'border-border hover:border-primary/60'
                        )}
                    >
                        <RedesignDocumentPreview
                            document={preview}
                            resolveImageSrc={resolveImageSrc}
                            padding={2}
                            className="w-full bg-muted"
                            style={artboardAspect(preview)}
                        />
                        <span className="truncate px-2 py-1.5 text-xs font-medium">{template.name}</span>
                    </button>
                )
            })}
        </div>
    )
}
```

- [ ] **Step 5: `ui/photo-controls.tsx`:**

```tsx
'use client'

import { resolveImageCrop, zoomImageCrop, type CanvasElementPatch, type CanvasImageElement } from '@/entities/canvas'
import { RangeField } from '@/features/canvas-editor'
import { cn } from '@/shared/lib/css/utils'
import { withFocus } from '../model/template-tool-actions'

export interface ToolProjectImage {
    versionId: string
    previewUrl: string
}

interface PhotoControlsProps {
    element: CanvasImageElement
    images: ToolProjectImage[]
    replacing: string | null
    onReplace: (versionId: string) => void
    onChange: (patch: CanvasElementPatch) => void
}

const percent = (value: number) => `${Math.round(value * 100)}%`

/** Swap the photo and frame it (zoom and position) without touching the canvas. */
export function PhotoControls({ element, images, replacing, onReplace, onChange }: PhotoControlsProps) {
    const crop = resolveImageCrop(element)
    const currentVersionId = element.source.kind === 'project-version' ? element.source.versionId : null

    return (
        <div className="flex flex-col gap-3">
            {images.length > 1 ? (
                <div className="grid grid-cols-5 gap-1.5" data-testid="social-tool-photos">
                    {images.map((image) => {
                        const current = image.versionId === currentVersionId
                        return (
                            <button
                                key={image.versionId}
                                type="button"
                                aria-label={current ? 'Current photo' : 'Use this photo'}
                                aria-pressed={current}
                                disabled={current || replacing !== null}
                                onClick={() => onReplace(image.versionId)}
                                className={cn(
                                    'aspect-square overflow-hidden rounded-md border border-border bg-muted',
                                    current && 'ring-2 ring-ring',
                                    replacing === image.versionId && 'animate-pulse'
                                )}
                            >
                                <img src={image.previewUrl} alt="" className="size-full object-cover" />
                            </button>
                        )
                    })}
                </div>
            ) : null}
            <RangeField
                label="Zoom"
                value={Math.min(crop.zoom, 5)}
                min={1}
                max={5}
                step={0.05}
                format={(value) => `${value.toFixed(2)}×`}
                onChange={(zoom) => onChange({ crop: zoomImageCrop(element, zoom) })}
                data-testid="social-tool-zoom"
            />
            <RangeField
                label="Horizontal position"
                value={crop.focusX}
                min={0}
                max={1}
                step={0.01}
                format={percent}
                onChange={(value) => onChange({ crop: withFocus(element, 'x', value) })}
            />
            <RangeField
                label="Vertical position"
                value={crop.focusY}
                min={0}
                max={1}
                step={0.01}
                format={percent}
                onChange={(value) => onChange({ crop: withFocus(element, 'y', value) })}
            />
        </div>
    )
}
```

- [ ] **Step 6: `ui/template-tool-form.tsx`:**

```tsx
'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import {
    findCanvasPresetBySize,
    findSlotElement,
    getCanvasPreset,
    getImageReplacePatch,
    reapplyTemplate,
    type CanvasDocument,
    type CanvasDocumentActions,
    type CanvasImageContent,
    type CanvasImageElement,
} from '@/entities/canvas'
import { cn } from '@/shared/lib/css/utils'
import type { TemplateToolDefinition } from '../model/social-tools'
import { currentTemplate, planTextChange } from '../model/template-tool-actions'
import { PhotoControls, type ToolProjectImage } from './photo-controls'
import { TemplatePicker } from './template-picker'

const controlClass =
    'w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'

interface TemplateToolFormProps {
    tool: TemplateToolDefinition
    document: CanvasDocument
    actions: CanvasDocumentActions
    images: ToolProjectImage[]
    loadProjectImage: (versionId: string) => Promise<CanvasImageContent | null>
    resolveImageSrc: (element: CanvasImageElement) => string
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="flex flex-col gap-2">
            <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h2>
            {children}
        </section>
    )
}

/** The tool's whole UI: every control edits the canvas document (autosaved, undoable). */
export function TemplateToolForm({ tool, document, actions, images, loadProjectImage, resolveImageSrc }: TemplateToolFormProps) {
    const [replacing, setReplacing] = useState<string | null>(null)
    const template = currentTemplate(document, tool)
    const photo = findSlotElement(document, 'primary-image')
    const preset = findCanvasPresetBySize(document)
    const colorElement = tool.colorSlot ? findSlotElement(document, tool.colorSlot) : undefined

    const setText = (slot: TemplateToolDefinition['fields'][number]['slot'], text: string) => {
        const change = planTextChange(document, tool, slot, text)
        if (change.kind === 'patch') actions.updateElement(change.elementId, { text: change.text })
        else actions.applyDocument(change.document)
    }

    const replacePhoto = async (versionId: string) => {
        if (photo?.type !== 'image') return
        setReplacing(versionId)
        try {
            const image = await loadProjectImage(versionId)
            if (!image) toast.error('Could not load that photo')
            else actions.updateElement(photo.id, getImageReplacePatch(image))
        } finally {
            setReplacing(null)
        }
    }

    return (
        <div className="flex flex-col gap-6" data-testid="social-tool-form">
            <Section title="Template">
                <TemplatePicker
                    tool={tool}
                    document={document}
                    resolveImageSrc={resolveImageSrc}
                    onPick={(next) => actions.applyDocument(reapplyTemplate(document, next))}
                />
            </Section>

            {tool.presetIds.length > 1 ? (
                <Section title="Format">
                    <select
                        className={cn(controlClass, 'h-9 py-0')}
                        value={preset?.id ?? ''}
                        data-testid="social-tool-format"
                        onChange={(event) => {
                            const next = getCanvasPreset(event.target.value)
                            if (next) actions.applyDocument(reapplyTemplate(document, template, next))
                        }}
                    >
                        {preset ? null : <option value="">Custom · {document.width} × {document.height}</option>}
                        {tool.presetIds.map((id) => {
                            const option = getCanvasPreset(id)!
                            return (
                                <option key={id} value={id}>
                                    {option.name} · {option.width} × {option.height}
                                </option>
                            )
                        })}
                    </select>
                </Section>
            ) : null}

            <Section title="Text">
                {tool.fields.map((field) => {
                    const element = findSlotElement(document, field.slot)
                    const value = element?.type === 'text' ? element.text : ''
                    const common = {
                        value,
                        placeholder: field.placeholder,
                        'aria-label': field.label,
                        'data-testid': `social-tool-field-${field.slot}`,
                        className: controlClass,
                        onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                            setText(field.slot, event.target.value),
                    }
                    return (
                        <label key={field.slot} className="flex flex-col gap-1">
                            <span className="text-[11px] text-muted-foreground">{field.label}</span>
                            {field.multiline ? <textarea rows={2} {...common} /> : <input type="text" {...common} />}
                        </label>
                    )
                })}
                {colorElement?.type === 'text' ? (
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="color"
                            value={colorElement.fill}
                            aria-label="Title colour"
                            className="size-8 cursor-pointer rounded-md border border-input p-0.5"
                            onChange={(event) => actions.updateElement(colorElement.id, { fill: event.target.value })}
                        />
                        Title colour
                    </label>
                ) : null}
            </Section>

            {photo?.type === 'image' ? (
                <Section title="Photo">
                    <PhotoControls
                        element={photo}
                        images={images}
                        replacing={replacing}
                        onReplace={(versionId) => void replacePhoto(versionId)}
                        onChange={(patch) => actions.updateElement(photo.id, patch)}
                    />
                </Section>
            ) : null}
        </div>
    )
}
```

Export from `src/features/social-tools/index.ts`:

```ts
export { TemplateToolForm } from './ui/template-tool-form'
export type { ToolProjectImage } from './ui/photo-controls'
export { isToolDocument } from './model/template-tool-actions'
```

- [ ] **Step 7: The shared frame** `src/views/social-tool-page/ui/social-tool-frame.tsx` (header, body and footer used by both tool pages):

```tsx
'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'

interface SocialToolFrameProps {
    title: string
    backHref: string
    actions?: ReactNode
    children: ReactNode
    footer?: ReactNode
}

/** Full-height tool layout (same frame height as the editor workspace). */
export function SocialToolFrame({ title, backHref, actions, children, footer }: SocialToolFrameProps) {
    return (
        <div className="flex h-svh min-h-0 flex-col overflow-hidden md:h-[calc(100svh-1rem)]" data-testid="social-tool">
            <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-3">
                <Link href={backHref} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                    <ArrowLeft className="size-4" aria-hidden />
                    Back
                </Link>
                <h1 className="truncate text-sm font-semibold">{title}</h1>
                <div className="ml-auto flex items-center gap-2">{actions}</div>
            </header>
            <div className="flex min-h-0 flex-1 flex-col md:flex-row">{children}</div>
            {footer ? <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-border px-3 py-2">{footer}</footer> : null}
        </div>
    )
}
```

- [ ] **Step 8: `template-tool-page.tsx`:**

```tsx
'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Download, Loader2, Redo2, Sparkles, SquarePen, Undo2 } from 'lucide-react'
import { Suspense, useCallback, useState } from 'react'
import { projectVersionImageUrl, useProjectCanvas, type CanvasImageElement } from '@/entities/canvas'
import {
    CanvasSaveStatusIndicator,
    InsufficientCreditsModal,
    RedesignDocumentPreview,
    useCanvasExport,
    useCanvasHistoryKeyboard,
    type CanvasRendererApi,
} from '@/features/canvas-editor'
import { useCreditBalance } from '@/features/credit-balance'
import { isToolDocument, TemplateToolForm, toolHref, type TemplateToolDefinition } from '@/features/social-tools'
import { CANVAS_HD_EXPORT_COST_CREDITS } from '@/shared/config/canvas-pricing.config'
import { Button } from '@/shared/ui/button'
import { SocialToolFrame } from './social-tool-frame'

interface TemplateToolPageProps {
    tool: TemplateToolDefinition
    projectId: string
}

export function TemplateToolPage(props: TemplateToolPageProps) {
    // useSearchParams needs a Suspense boundary.
    return (
        <Suspense fallback={<ToolLoading />}>
            <TemplateToolPageContent {...props} />
        </Suspense>
    )
}

function TemplateToolPageContent({ tool, projectId }: TemplateToolPageProps) {
    const searchParams = useSearchParams()
    const project = useProjectCanvas(projectId, { initialCanvasId: searchParams.get('canvas') })
    const { document, actions, history, activeCanvasId } = project
    const { refreshBalance } = useCreditBalance()
    const exporter = useCanvasExport({ projectId, onCharged: () => void refreshBalance() })
    const [renderer, setRenderer] = useState<CanvasRendererApi | null>(null)
    useCanvasHistoryKeyboard(history)

    const resolveImageSrc = useCallback(
        (element: CanvasImageElement) =>
            element.source.kind === 'project-version'
                ? projectVersionImageUrl(projectId, element.source.versionId)
                : element.src,
        [projectId]
    )

    const editorHref = `/editor/${projectId}/canvas${activeCanvasId ? `?canvas=${activeCanvasId}` : ''}`
    const name = project.canvases.find((canvas) => canvas.id === activeCanvasId)?.name ?? tool.title

    if (project.status === 'loading') return <ToolLoading />
    if (project.status === 'error' || !document) {
        return (
            <div role="alert" data-testid="canvas-error" className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
                {project.error ?? 'Could not load the design'}
            </div>
        )
    }

    if (!isToolDocument(document, tool)) {
        return (
            <SocialToolFrame title={tool.title} backHref={toolHref(tool.id)}>
                <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center" data-testid="social-tool-foreign">
                    <p className="text-sm text-muted-foreground">This design wasn&apos;t made with the {tool.title}.</p>
                    <div className="flex gap-2">
                        <Button asChild variant="outline"><Link href={editorHref}>Open in editor</Link></Button>
                        <Button asChild><Link href={toolHref(tool.id)}>Start new</Link></Button>
                    </div>
                </div>
            </SocialToolFrame>
        )
    }

    const images = project.images.map((image) => ({
        versionId: image.versionId,
        previewUrl: projectVersionImageUrl(projectId, image.versionId),
    }))

    return (
        <SocialToolFrame
            title={tool.title}
            backHref={toolHref(tool.id)}
            actions={
                <>
                    <CanvasSaveStatusIndicator status={project.saveStatus} />
                    <Button variant="ghost" size="icon-sm" aria-label="Undo" disabled={!history.canUndo} onClick={history.undo}>
                        <Undo2 />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label="Redo" disabled={!history.canRedo} onClick={history.redo}>
                        <Redo2 />
                    </Button>
                    <Button asChild variant="outline" size="sm">
                        <Link href={editorHref} data-testid="social-tool-open-editor">
                            <SquarePen />
                            Open in editor
                        </Link>
                    </Button>
                </>
            }
            footer={
                <>
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={!renderer || exporter.pending !== null}
                        onClick={() => renderer && void exporter.exportStandard(renderer, name)}
                        data-testid="social-tool-download"
                    >
                        {exporter.pending === 'export-standard' ? <Loader2 className="animate-spin" /> : <Download />}
                        Download PNG
                    </Button>
                    <Button
                        size="sm"
                        disabled={!renderer || exporter.pending !== null}
                        onClick={() => renderer && void exporter.exportHd(renderer, name)}
                    >
                        {exporter.pending === 'export-hd' ? <Loader2 className="animate-spin" /> : <Sparkles />}
                        HD · {CANVAS_HD_EXPORT_COST_CREDITS} credits
                    </Button>
                </>
            }
        >
            <aside className="max-h-[50%] shrink-0 overflow-y-auto border-b border-border p-4 md:max-h-none md:w-96 md:border-r md:border-b-0">
                <TemplateToolForm
                    tool={tool}
                    document={document}
                    actions={actions}
                    images={images}
                    loadProjectImage={project.loadVersionImage}
                    resolveImageSrc={resolveImageSrc}
                />
            </aside>
            <div className="relative min-h-0 min-w-0 flex-1 bg-muted" data-testid="social-tool-preview">
                <RedesignDocumentPreview
                    document={document}
                    resolveImageSrc={resolveImageSrc}
                    padding={32}
                    onRendererReady={setRenderer}
                    className="absolute inset-0"
                />
            </div>
            {exporter.insufficientOpen && <InsufficientCreditsModal onClose={exporter.closeInsufficient} />}
        </SocialToolFrame>
    )
}

function ToolLoading() {
    return (
        <div className="flex min-h-0 flex-1 items-center justify-center text-muted-foreground">
            <Loader2 className="size-5 animate-spin" aria-hidden />
            <span className="sr-only">Loading</span>
        </div>
    )
}
```

`src/views/social-tool-page/index.ts`: `export { TemplateToolPage } from './ui/template-tool-page'`.

- [ ] **Step 9: Route** `src/app/(app)/tools/[tool]/[projectId]/page.tsx` (Task 7 adds the formats branch):

```tsx
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getSocialTool, isTemplateTool } from '@/features/social-tools'
import { TemplateToolPage } from '@/views/social-tool-page'

type PageProps = { params: Promise<{ tool: string; projectId: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    return { title: getSocialTool((await params).tool)?.title ?? 'Tools' }
}

export default async function SocialToolRoutePage({ params }: PageProps) {
    const { tool: toolId, projectId } = await params
    const tool = getSocialTool(toolId)
    if (!tool || !isTemplateTool(tool)) notFound()
    return <TemplateToolPage tool={tool} projectId={projectId} />
}
```

Check that `/tools/meme` (the contained group) and `/tools/meme/<id>` (this file) both resolve. If Next rejects the split across route groups at build or dev time, move this file to `src/app/(app)/(contained)/tools/[tool]/[projectId]/page.tsx`, and in `SocialToolFrame` add a class that cancels the container padding. Record the choice in the spec's Routes section.

- [ ] **Step 10: Write the e2e** `tests/e2e/specs/social-tools.spec.ts`:

```ts
import { expect, test, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { signIn } from '../support/auth'
import { mockCanvasApi } from '../support/canvas-api-mock'

const fixture = path.resolve(process.cwd(), 'tests/e2e/fixtures/editor-upload.png')
const createdProjectIds: string[] = []

interface StoredDocument {
    version: 1
    width: number
    height: number
    templateId?: string
    background: { type: 'transparent' } | { type: 'solid'; color: string }
    elements: Array<{ id: string; type: 'image' | 'text'; text?: string; slot?: string }>
}

async function createProject(page: Page) {
    const response = await page.request.post('/api/projects', {
        multipart: { file: { name: 'editor-upload.png', mimeType: 'image/png', buffer: fs.readFileSync(fixture) } },
    })
    expect(response.status()).toBe(201)
    const { project } = (await response.json()) as { project: { id: string } }
    createdProjectIds.push(project.id)
    const detail = (await (await page.request.get(`/api/projects/${project.id}`)).json()) as {
        versions: { id: string; status: string; imageUrl: string | null }[]
    }
    const images = detail.versions
        .filter((version) => version.status === 'completed' && version.imageUrl)
        .map((version) => ({ versionId: version.id, url: version.imageUrl as string }))
    return { projectId: project.id, images }
}

const slotText = (doc: StoredDocument | null, slot: string) => doc?.elements.find((element) => element.slot === slot)?.text

test.describe('Social tools', () => {
    test.afterEach(async ({ page }) => {
        for (const id of createdProjectIds.splice(0)) await page.request.delete(`/api/projects/${id}`)
    })

    test('meme: pick a photo, type captions, reload and open in the editor', async ({ page }) => {
        await signIn(page)
        const { projectId, images } = await createProject(page)
        const canvas = await mockCanvasApi<StoredDocument>(page, projectId, images)
        const posts: string[] = []
        page.on('request', (request) => {
            if (request.method() === 'POST' && request.url().endsWith(`/api/projects/${projectId}/canvases`)) posts.push(request.url())
        })

        await page.locator('[data-testid="nav-tool-meme"]').click()
        const card = page.locator(`[data-testid="editor-session"] a[href$="${projectId}/chat"]`)
        // Double click must still create exactly one canvas.
        await card.dblclick()
        await page.waitForURL(new RegExp(`/tools/meme/${projectId}\\?canvas=canvas-1`))
        expect(posts).toHaveLength(1)
        expect(canvas.canvases[0].document?.templateId).toBe('meme-classic')

        await page.locator('[data-testid="social-tool-field-top-text"]').fill('When the build passes')
        await page.locator('[data-testid="social-tool-field-bottom-text"]').fill('On the first try')
        await expect.poll(() => slotText(canvas.lastSaveOf('canvas-1'), 'bottom-text')).toBe('On the first try')

        await page.reload()
        await expect(page.locator('[data-testid="social-tool-field-top-text"]')).toHaveValue('When the build passes')

        // Type and leave at once: the pending save still reaches the editor.
        await page.locator('[data-testid="social-tool-field-top-text"]').fill('Fresh caption')
        await page.locator('[data-testid="social-tool-open-editor"]').click()
        await page.waitForURL(new RegExp(`/editor/${projectId}/canvas\\?canvas=canvas-1`))
        await expect.poll(() => slotText(canvas.lastSaveOf('canvas-1'), 'top-text')).toBe('Fresh caption')
    })

    test('a design not made with the tool shows the guard', async ({ page }) => {
        await signIn(page)
        const { projectId, images } = await createProject(page)
        const canvas = await mockCanvasApi<StoredDocument>(page, projectId, images)
        const plain = canvas.addCanvas('Main', {
            version: 1,
            width: 1080,
            height: 1080,
            background: { type: 'solid', color: '#ffffff' },
            elements: [],
        })
        await page.goto(`/tools/meme/${projectId}?canvas=${plain.id}`)
        await expect(page.locator('[data-testid="social-tool-foreign"]')).toBeVisible()
    })

    test('an unknown tool is a 404', async ({ page }) => {
        await signIn(page)
        const response = await page.goto('/tools/nope')
        expect(response?.status()).toBe(404)
    })
})
```

Note: `ProjectSessionList` links default to `/editor/{id}/chat`, but `onOpen` intercepts the click. That is why the selector matches `…/chat`.

- [ ] **Step 11: Verify.**

Run: `npx tsc --noEmit && npx vitest run && npx eslint src/features/social-tools src/views/social-tool-page "src/app/(app)/tools"`
Expected: PASS; lint has 0 errors (only `<img>` warnings allowed).

Run: `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/social-tools.spec.ts --workers=1`
Expected: 3 passed.

---

### Task 7: Social formats page

**Files:**
- Create: `src/features/social-tools/model/formats-contracts.ts`
- Create: `src/features/social-tools/model/use-project-images.ts`
- Create: `src/features/social-tools/ui/social-formats-tool.tsx`
- Modify: `src/features/social-tools/index.ts`
- Create: `src/views/social-tool-page/ui/social-formats-page.tsx`
- Modify: `src/views/social-tool-page/index.ts`, `src/app/(app)/tools/[tool]/[projectId]/page.tsx`
- Test: `tests/e2e/specs/social-formats.spec.ts`

**Interfaces:**
- Consumes: `generateCreativeSeries(projectId, { requestId, sourceVersionId, presetIds, templateId, texts })` (Task 2), `listProjectCanvases`, `useCanvasExport`, `RedesignDocumentPreview`, `isInsufficientCredits`.
- Produces:

```ts
export interface CreativeSeriesRequest { requestId: string; sourceVersionId: string; presetIds: string[]; templateId: string | null; headline: string }
export interface CreativeSeriesCanvas { id: string; name: string; document: CanvasDocument | null }
export type CreativeSeriesOutcome =
    | { ok: true; canvases: CreativeSeriesCanvas[] }
    | { ok: false; retryable: boolean; message: string | null }
export function useProjectImages(projectId: string): { status: 'loading' | 'ready' | 'error'; error: string | null; images: ToolProjectImage[] }
```

- [ ] **Step 1: Write the failing e2e** `tests/e2e/specs/social-formats.spec.ts`. It replaces the deleted `canvas-series.spec.ts`:

```ts
import { expect, test, type Page, type Route } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { signIn } from '../support/auth'
import { mockCanvasApi } from '../support/canvas-api-mock'

const fixture = path.resolve(process.cwd(), 'tests/e2e/fixtures/editor-upload.png')
const createdProjectIds: string[] = []

interface StoredDocument {
    version: 1
    width: number
    height: number
    background: { type: 'solid'; color: string }
    elements: Array<{ id: string; type: 'image' | 'text'; text?: string }>
}
interface SeriesBody {
    requestId: string
    sourceVersionId: string
    presetIds: string[]
    templateId?: string | null
    texts?: { headline?: string }
}

const SIZES: Record<string, [string, number, number]> = {
    'instagram-post': ['Instagram Post', 1080, 1080],
    'instagram-story': ['Instagram Story / Reel', 1080, 1920],
    'linkedin-post': ['LinkedIn Post', 1200, 627],
    'x-post': ['X Post', 1600, 900],
}

async function openFormats(page: Page) {
    await signIn(page)
    const response = await page.request.post('/api/projects', {
        multipart: { file: { name: 'editor-upload.png', mimeType: 'image/png', buffer: fs.readFileSync(fixture) } },
    })
    const { project } = (await response.json()) as { project: { id: string } }
    createdProjectIds.push(project.id)
    const detail = (await (await page.request.get(`/api/projects/${project.id}`)).json()) as {
        versions: { id: string; status: string; imageUrl: string | null }[]
    }
    const images = detail.versions
        .filter((version) => version.status === 'completed' && version.imageUrl)
        .map((version) => ({ versionId: version.id, url: version.imageUrl as string }))
    const canvas = await mockCanvasApi<StoredDocument>(page, project.id, images)
    const requests: SeriesBody[] = []
    await page.route(`**/api/projects/${project.id}/canvases/series`, async (route: Route) => {
        const body = route.request().postDataJSON() as SeriesBody
        requests.push(body)
        const created = body.presetIds.map((id) => {
            const [name, width, height] = SIZES[id]
            return canvas.addCanvas(name, {
                version: 1,
                width,
                height,
                background: { type: 'solid', color: '#ffffff' },
                elements: [{ id: `text-${id}`, type: 'text', text: body.texts?.headline ?? '' }],
            })
        })
        await route.fulfill({ status: 201, json: { runId: 'run-1', canvases: created } })
    })
    await page.goto(`/tools/formats/${project.id}`)
    await expect(page.locator('[data-testid="social-formats"]')).toBeVisible()
    return { projectId: project.id, canvas, requests }
}

test.describe('Social formats', () => {
    test.afterEach(async ({ page }) => {
        for (const id of createdProjectIds.splice(0)) await page.request.delete(`/api/projects/${id}`)
    })

    test('generates one creative per format and opens one in the editor', async ({ page }) => {
        const { projectId, canvas, requests } = await openFormats(page)

        await expect(page.locator('[data-testid="social-formats-cost"]')).toContainText('12 credits')
        await page.locator('[data-testid="social-formats-format-instagram-post"]').uncheck()
        await page.locator('[data-testid="social-formats-format-linkedin-post"]').uncheck()
        await page.locator('[data-testid="social-formats-template"]').selectOption('banner-bold-overlay')
        await page.locator('[data-testid="social-formats-headline"]').fill('Autumn drop')
        await page.locator('[data-testid="social-formats-generate"]').click()

        await expect(page.locator('[data-testid="social-formats-result"]')).toHaveCount(2)
        expect(requests[0]).toMatchObject({
            presetIds: ['instagram-story', 'x-post'],
            templateId: 'banner-bold-overlay',
            texts: { headline: 'Autumn drop' },
        })

        const storyId = canvas.canvases[0].id
        await page.locator('[data-testid="social-formats-result"]').first().getByRole('link', { name: 'Open in editor', exact: true }).click()
        await page.waitForURL(new RegExp(`/editor/${projectId}/canvas\\?canvas=${storyId}`))
        await expect(page.locator('[data-testid="canvas-workspace"] [data-testid="canvas-stage"]').last()).toHaveAttribute(
            'data-element-count',
            '1'
        )
    })

    test('the headline field appears only with a template', async ({ page }) => {
        await openFormats(page)
        await expect(page.locator('[data-testid="social-formats-headline"]')).toHaveCount(0)
        await page.locator('[data-testid="social-formats-template"]').selectOption('meme-classic')
        await expect(page.locator('[data-testid="social-formats-headline"]')).toBeVisible()
    })

    test('insufficient credits opens the buy-credits modal and creates nothing', async ({ page }) => {
        const { projectId, canvas } = await openFormats(page)
        await page.route(`**/api/projects/${projectId}/canvases/series`, (route) =>
            route.fulfill({ status: 400, json: { error: 'Insufficient credits' } })
        )
        await page.locator('[data-testid="social-formats-generate"]').click()
        await expect(page.locator('[data-testid="canvas-insufficient-modal"]')).toBeVisible()
        expect(canvas.canvases).toHaveLength(0)
    })
})
```

- [ ] **Step 2: Run it.** `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/social-formats.spec.ts --workers=1`. Expected: FAIL (the page 404s).

- [ ] **Step 3: `formats-contracts.ts`:**

```ts
import type { CanvasDocument } from '@/entities/canvas'

export interface CreativeSeriesRequest {
    /** Idempotency key: new per paid attempt, reused only to retry that attempt. */
    requestId: string
    sourceVersionId: string
    presetIds: string[]
    templateId: string | null
    /** Sent as `texts.headline` when a template is chosen. */
    headline: string
}

export interface CreativeSeriesCanvas {
    id: string
    name: string
    document: CanvasDocument | null
}

/** On failure `message` is null when the page already informed the user (buy-credits modal). */
export type CreativeSeriesOutcome =
    | { ok: true; canvases: CreativeSeriesCanvas[] }
    | { ok: false; retryable: boolean; message: string | null }
```

- [ ] **Step 4: `use-project-images.ts`:**

```ts
'use client'

import { useEffect, useState } from 'react'
import { listProjectCanvases, projectVersionImageUrl } from '@/entities/canvas'
import { apiErrorMessage } from '@/shared/api/client/api-error-message'
import type { ToolProjectImage } from '../ui/photo-controls'

interface ProjectImagesState {
    projectId: string
    status: 'ready' | 'error'
    error: string | null
    images: ToolProjectImage[]
}

/** The project's images (completed versions, oldest first) with same-origin previews. */
export function useProjectImages(projectId: string) {
    const [state, setState] = useState<ProjectImagesState | null>(null)

    useEffect(() => {
        const controller = new AbortController()
        listProjectCanvases(projectId, controller.signal)
            .then(({ images }) =>
                setState({
                    projectId,
                    status: 'ready',
                    error: null,
                    images: images.map((image) => ({
                        versionId: image.versionId,
                        previewUrl: projectVersionImageUrl(projectId, image.versionId),
                    })),
                })
            )
            .catch((error) => {
                if (controller.signal.aborted) return
                setState({ projectId, status: 'error', error: apiErrorMessage(error) ?? 'Could not load the project', images: [] })
            })
        return () => controller.abort()
    }, [projectId])

    const current = state?.projectId === projectId ? state : null
    return {
        status: current?.status ?? ('loading' as const),
        error: current?.error ?? null,
        images: current?.images ?? [],
    }
}
```

- [ ] **Step 5: `ui/social-formats-tool.tsx`.** This is the former editor sheet (`creative-series-panel.tsx`, deleted in Task 4 and never committed) as a page section. Write it from this listing:

```tsx
'use client'

import Link from 'next/link'
import { AlertTriangle, Download, Loader2, SquarePen } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { CANVAS_PRESETS, getCanvasTemplates, type CanvasImageElement } from '@/entities/canvas'
import { artboardAspect, RedesignDocumentPreview, type CanvasRendererApi } from '@/features/canvas-editor'
import { cn } from '@/shared/lib/css/utils'
import { Button } from '@/shared/ui/button'
import type { CreativeSeriesCanvas, CreativeSeriesOutcome, CreativeSeriesRequest } from '../model/formats-contracts'
import type { ToolProjectImage } from './photo-controls'

const DEFAULT_PRESET_IDS = ['instagram-post', 'instagram-story', 'linkedin-post', 'x-post']
const PHOTO_ONLY = ''
const controlClass =
    'w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'

interface SocialFormatsToolProps {
    projectId: string
    images: ToolProjectImage[]
    balance: number
    costPerFormat: number
    exportPending: boolean
    resolveImageSrc: (element: CanvasImageElement) => string
    generate: (request: CreativeSeriesRequest) => Promise<CreativeSeriesOutcome>
    exportPng: (renderer: CanvasRendererApi, name: string) => void
}

type Phase = { name: 'form' } | { name: 'generating' } | { name: 'results'; canvases: CreativeSeriesCanvas[] }

/** One photo → one new canvas per format (paid). Results are ordinary canvases. */
export function SocialFormatsTool({
    projectId,
    images,
    balance,
    costPerFormat,
    exportPending,
    resolveImageSrc,
    generate,
    exportPng,
}: SocialFormatsToolProps) {
    const [sourceVersionId, setSourceVersionId] = useState<string | null>(null)
    const [presetIds, setPresetIds] = useState<string[]>(DEFAULT_PRESET_IDS)
    const [templateId, setTemplateId] = useState(PHOTO_ONLY)
    const [headline, setHeadline] = useState('')
    const [phase, setPhase] = useState<Phase>({ name: 'form' })
    const [error, setError] = useState<string | null>(null)
    /** Kept after a retryable failure so the retry can never charge twice. */
    const requestIdRef = useRef<string | null>(null)
    const [renderers, setRenderers] = useState<Record<string, CanvasRendererApi>>({})
    const rendererCallbacks = useRef(new Map<string, (api: CanvasRendererApi | null) => void>())
    const rendererCallback = useCallback((canvasId: string) => {
        let callback = rendererCallbacks.current.get(canvasId)
        if (!callback) {
            callback = (api) =>
                setRenderers((current) => {
                    const next = { ...current }
                    if (api) next[canvasId] = api
                    else delete next[canvasId]
                    return next
                })
            rendererCallbacks.current.set(canvasId, callback)
        }
        return callback
    }, [])

    /** A different request is a new paid attempt: never reuse the previous idempotency key for it. */
    const changeRequest = <T,>(set: (value: T) => void) => (value: T) => {
        requestIdRef.current = null
        set(value)
    }
    const togglePreset = changeRequest((id: string) =>
        setPresetIds((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]))
    )
    const chooseSource = changeRequest(setSourceVersionId)
    const chooseTemplate = changeRequest(setTemplateId)
    const changeHeadline = changeRequest(setHeadline)

    const source = sourceVersionId ?? images.at(-1)?.versionId ?? null
    const cost = presetIds.length * costPerFormat
    const generating = phase.name === 'generating'

    const run = async () => {
        if (!source || presetIds.length === 0) return
        requestIdRef.current ??= crypto.randomUUID()
        setError(null)
        setPhase({ name: 'generating' })
        const outcome = await generate({
            requestId: requestIdRef.current,
            sourceVersionId: source,
            // Keep the catalog order, whatever order they were ticked in.
            presetIds: CANVAS_PRESETS.filter((preset) => presetIds.includes(preset.id)).map((preset) => preset.id),
            templateId: templateId || null,
            headline: templateId ? headline : '',
        })
        if (outcome.ok) {
            requestIdRef.current = null
            setPhase({ name: 'results', canvases: outcome.canvases })
            return
        }
        if (!outcome.retryable) requestIdRef.current = null
        setError(outcome.message)
        setPhase({ name: 'form' })
    }

    if (phase.name === 'results') {
        return (
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4" data-testid="social-formats">
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {phase.canvases.map((canvas) => (
                        <div key={canvas.id} className="flex flex-col overflow-hidden rounded-lg border border-border" data-testid="social-formats-result">
                            {canvas.document ? (
                                <RedesignDocumentPreview
                                    document={canvas.document}
                                    resolveImageSrc={resolveImageSrc}
                                    padding={4}
                                    onRendererReady={rendererCallback(canvas.id)}
                                    className="w-full bg-muted"
                                    style={artboardAspect(canvas.document)}
                                />
                            ) : null}
                            <span className="truncate px-2 pt-1.5 text-xs font-medium">{canvas.name}</span>
                            <span className="grid grid-cols-2 gap-1.5 p-2">
                                <Button asChild size="xs" variant="outline">
                                    <Link href={`/editor/${projectId}/canvas?canvas=${canvas.id}`}>
                                        <SquarePen />
                                        Open in editor
                                    </Link>
                                </Button>
                                <Button
                                    type="button"
                                    size="xs"
                                    variant="outline"
                                    disabled={!renderers[canvas.id] || exportPending}
                                    onClick={() => renderers[canvas.id] && exportPng(renderers[canvas.id], canvas.name)}
                                >
                                    <Download />
                                    PNG
                                </Button>
                            </span>
                        </div>
                    ))}
                </div>
                <Button type="button" variant="outline" className="self-start" onClick={() => setPhase({ name: 'form' })}>
                    Create another series
                </Button>
            </div>
        )
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto" data-testid="social-formats">
            <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4">
                {error ? (
                    <div role="alert" data-testid="social-formats-error" className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                        <span>{error}</span>
                    </div>
                ) : null}

                <fieldset className="flex flex-col gap-2" disabled={generating}>
                    <legend className="mb-2 text-sm font-medium">Photo</legend>
                    <div className="grid grid-cols-6 gap-1.5">
                        {images.map((image) => (
                            <button
                                key={image.versionId}
                                type="button"
                                aria-pressed={image.versionId === source}
                                aria-label="Use this photo"
                                onClick={() => chooseSource(image.versionId)}
                                className={cn(
                                    'aspect-square overflow-hidden rounded-md border bg-muted',
                                    image.versionId === source ? 'border-primary ring-2 ring-primary/40' : 'border-border'
                                )}
                            >
                                <img src={image.previewUrl} alt="" className="size-full object-cover" />
                            </button>
                        ))}
                    </div>
                </fieldset>

                <fieldset className="flex flex-col gap-1.5" disabled={generating}>
                    <legend className="mb-2 text-sm font-medium">Formats</legend>
                    {CANVAS_PRESETS.map((preset) => (
                        <label key={preset.id} className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={presetIds.includes(preset.id)}
                                onChange={() => togglePreset(preset.id)}
                                data-testid={`social-formats-format-${preset.id}`}
                                className="size-4 accent-primary"
                            />
                            <span className="flex-1">{preset.name}</span>
                            <span className="text-xs text-muted-foreground tabular-nums">
                                {preset.width} × {preset.height}
                            </span>
                        </label>
                    ))}
                </fieldset>

                <fieldset className="flex flex-col gap-3" disabled={generating}>
                    <label className="flex flex-col gap-1">
                        <span className="text-sm font-medium">Design</span>
                        <select
                            value={templateId}
                            onChange={(event) => chooseTemplate(event.target.value)}
                            className={cn(controlClass, 'h-9 py-0')}
                            data-testid="social-formats-template"
                        >
                            <option value={PHOTO_ONLY}>Photo only</option>
                            {getCanvasTemplates().map((template) => (
                                <option key={template.id} value={template.id}>
                                    Template · {template.name}
                                </option>
                            ))}
                        </select>
                    </label>
                    {templateId ? (
                        <label className="flex flex-col gap-1">
                            <span className="text-sm font-medium">Headline</span>
                            <input
                                type="text"
                                value={headline}
                                maxLength={200}
                                onChange={(event) => changeHeadline(event.target.value)}
                                placeholder="Your headline here"
                                className={controlClass}
                                data-testid="social-formats-headline"
                            />
                        </label>
                    ) : null}
                </fieldset>

                <div className="flex flex-col gap-2 border-t border-border pt-4">
                    <p data-testid="social-formats-cost" className={cn('text-sm', balance < cost ? 'text-destructive' : 'text-muted-foreground')}>
                        Uses <span className="font-semibold">{cost} credits</span> ({costPerFormat} per format). You have {balance}.
                    </p>
                    <Button
                        type="button"
                        disabled={!source || presetIds.length === 0 || generating}
                        onClick={() => void run()}
                        data-testid="social-formats-generate"
                    >
                        {generating ? <Loader2 className="animate-spin" /> : null}
                        {generating ? 'Creating…' : `Create ${presetIds.length} creative${presetIds.length === 1 ? '' : 's'}`}
                    </Button>
                </div>
            </div>
        </div>
    )
}
```

Add to `src/features/social-tools/index.ts`:

```ts
export { SocialFormatsTool } from './ui/social-formats-tool'
export { useProjectImages } from './model/use-project-images'
export type { CreativeSeriesCanvas, CreativeSeriesOutcome, CreativeSeriesRequest } from './model/formats-contracts'
```

- [ ] **Step 6: `social-formats-page.tsx`.** The error mapping is the one removed from `project-canvas-page.tsx` in Task 4:

```tsx
'use client'

import { useCallback } from 'react'
import { generateCreativeSeries, projectVersionImageUrl, type CanvasImageElement } from '@/entities/canvas'
import { InsufficientCreditsModal, isInsufficientCredits, useCanvasExport } from '@/features/canvas-editor'
import { useCreditBalance } from '@/features/credit-balance'
import {
    SocialFormatsTool,
    toolHref,
    useProjectImages,
    type CreativeSeriesOutcome,
    type CreativeSeriesRequest,
    type FormatsToolDefinition,
} from '@/features/social-tools'
import { apiErrorMessage, apiErrorStatus } from '@/shared/api/client/api-error-message'
import { CANVAS_SERIES_COST_PER_FORMAT_CREDITS } from '@/shared/config/canvas-pricing.config'
import { SocialToolFrame } from './social-tool-frame'

export function SocialFormatsPage({ tool, projectId }: { tool: FormatsToolDefinition; projectId: string }) {
    const { status, error, images } = useProjectImages(projectId)
    const { balance, refreshBalance } = useCreditBalance()
    const exporter = useCanvasExport({ projectId, onCharged: () => void refreshBalance() })

    const resolveImageSrc = useCallback(
        (element: CanvasImageElement) =>
            element.source.kind === 'project-version'
                ? projectVersionImageUrl(projectId, element.source.versionId)
                : element.src,
        [projectId]
    )

    const generate = useCallback(
        async ({ headline, ...request }: CreativeSeriesRequest): Promise<CreativeSeriesOutcome> => {
            try {
                const result = await generateCreativeSeries(projectId, {
                    ...request,
                    texts: request.templateId && headline.trim() ? { headline: headline.trim() } : undefined,
                })
                void refreshBalance()
                return { ok: true, canvases: result.canvases }
            } catch (seriesError) {
                const errorStatus = apiErrorStatus(seriesError)
                if (isInsufficientCredits(seriesError)) {
                    exporter.openInsufficient()
                    return { ok: false, retryable: false, message: null }
                }
                if (errorStatus === 409) {
                    return { ok: false, retryable: true, message: 'Your series is still being created. Try again in a moment.' }
                }
                // Unknown outcome: the same request id may be resent — the server never charges twice for it.
                if (errorStatus === undefined || (errorStatus >= 500 && errorStatus !== 502)) {
                    return {
                        ok: false,
                        retryable: true,
                        message: 'Connection problem while creating. Try again — you will not be charged twice.',
                    }
                }
                return {
                    ok: false,
                    retryable: false,
                    message: apiErrorMessage(seriesError) ?? 'Could not create the series. You were not charged.',
                }
            }
        },
        [projectId, refreshBalance, exporter]
    )

    return (
        <SocialToolFrame title={tool.title} backHref={toolHref('formats')}>
            {status === 'ready' ? (
                <SocialFormatsTool
                    projectId={projectId}
                    images={images}
                    balance={balance}
                    costPerFormat={CANVAS_SERIES_COST_PER_FORMAT_CREDITS}
                    exportPending={exporter.pending !== null}
                    resolveImageSrc={resolveImageSrc}
                    generate={generate}
                    exportPng={(renderer, name) => void exporter.exportStandard(renderer, name)}
                />
            ) : (
                <div role={status === 'error' ? 'alert' : 'status'} className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
                    {status === 'error' ? error : 'Loading…'}
                </div>
            )}
            {exporter.insufficientOpen && <InsufficientCreditsModal onClose={exporter.closeInsufficient} />}
        </SocialToolFrame>
    )
}
```

`exporter` is a new object on every render, so `generate` is recreated every render. That is harmless here: nothing memoises on it. If the linter flags the dependency, destructure `const { openInsufficient } = exporter` and depend on that.

Add `export { SocialFormatsPage } from './ui/social-formats-page'` to `src/views/social-tool-page/index.ts`.

- [ ] **Step 7: Route branch.** In `src/app/(app)/tools/[tool]/[projectId]/page.tsx`:

```tsx
import { getSocialTool, isTemplateTool } from '@/features/social-tools'
import { SocialFormatsPage, TemplateToolPage } from '@/views/social-tool-page'
// ...
    const tool = getSocialTool(toolId)
    if (!tool) notFound()
    return isTemplateTool(tool) ? (
        <TemplateToolPage tool={tool} projectId={projectId} />
    ) : (
        <SocialFormatsPage tool={tool} projectId={projectId} />
    )
```

- [ ] **Step 8: Verify.**

Run: `npx tsc --noEmit && npx vitest run && npx eslint src/features/social-tools src/views/social-tool-page "src/app/(app)/tools"`
Expected: PASS; lint has 0 errors.

Run: `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/social-formats.spec.ts --workers=1`
Expected: 3 passed.

---

### Task 8: End-to-end verification

**Files:** none (verification only), apart from updating the spec's Routes section if Task 6 Step 9 changed the route layout.

- [ ] **Step 1: Full unit, typecheck and lint.**

Run: `npx vitest run && npx tsc --noEmit`
Expected: all PASS.

Run: `npx eslint src/entities/canvas src/features/canvas-editor src/features/social-tools src/features/photo-editor src/views src/widgets/sidebar "src/app/(app)"`
Expected: 0 errors in touched files. Pre-existing errors elsewhere in the repo are not in scope.

- [ ] **Step 2: All canvas and tools e2e.**

Run: `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/canvas.spec.ts tests/e2e/specs/canvas-workspace.spec.ts tests/e2e/specs/canvas-redesign.spec.ts tests/e2e/specs/social-tools.spec.ts tests/e2e/specs/social-formats.spec.ts tests/e2e/specs/sidebar-navigation.spec.ts --workers=2`
Expected: all pass. The dev server is known to time out under 6 workers; re-run a failed test alone before treating it as a regression.

- [ ] **Step 3: Manual check in the browser pane** (dev server on :3000):
  1. Sidebar → Meme generator → pick a photo → type captions → switch to Caption band (the texts stay) → Download PNG.
  2. Banner maker → change the format from LinkedIn to Story (the layout adapts) → Open in editor.
  3. Editor toolbar: only Add text, Undo, Redo, Redesign, save status, Export PNG, HD.
  4. Social formats → 2 formats with a template and a headline → results → Open in editor.

- [ ] **Step 4: Report** the results, including any flaky tests with their re-run outcome, to the user. Commit only if they ask.
