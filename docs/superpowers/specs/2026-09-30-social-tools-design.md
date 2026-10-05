# Social Tools — Design

**Purpose**: Specify how the social-content features move out of the canvas editor into four separate tools in the sidebar (Meme generator, Thumbnail maker, Banner maker, Social formats), and how the canvas editor is simplified afterwards.
**Audience**: Developers and LLM agents implementing or reviewing the change.
**Last Updated**: 2026-09-30

## Context

The canvas editor (`/editor/[projectId]/canvas`) now contains every social-content feature:

- **Toolbar (10 actions):** Add text, Templates, Undo, Redo, Redesign, Series, Remove background, Export PNG, HD.
- **Inspector:** format, crop, replace image, remove background, and text effects.
- **Strip:** switching between the project's canvases.

Users find it overloaded. The goal is to turn each common job into a small, focused tool that can be reached from the sidebar. All tools use the same engine (`CanvasDocument`, templates, presets, crop, rich text, autosave). The canvas editor stays available as the advanced editor for any design.

## Decisions Already Made

These were agreed with the product owner before this spec was written.

| # | Decision |
| --- | --- |
| Tool model | Each tool is a mini-app: its own screen with a form and a live preview. It is built on the same `CanvasDocument` engine. "Open in editor" leads to the full canvas editor. |
| Tools | Meme generator, Thumbnail maker, Banner maker, Social formats. |
| Persistence | Every tool session works on a canvas inside a project (upload a photo or pick an existing project). The result autosaves, appears in "Your designs" and opens in the editor. |
| Social formats | Stays paid: 3 credits per format, through the existing creative-series endpoint. |
| Approach | Tools are thin UIs over the same document. Form fields edit elements marked with a persisted template **slot**, so the form survives a reload. |

## Architecture

### Navigation

The sidebar (`src/widgets/sidebar/ui/variants/variant-01.tsx`) gets a new group after **Create**:

| Group | Item | URL | Active when |
| --- | --- | --- | --- |
| Create | AI Chat | `/editor` | unchanged |
| Create | Editor (was "Canvas") | `/canvas` | unchanged |
| Social tools | Meme generator | `/tools/meme` | path starts with `/tools/meme` |
| Social tools | Thumbnail maker | `/tools/thumbnail` | path starts with `/tools/thumbnail` |
| Social tools | Banner maker | `/tools/banner` | path starts with `/tools/banner` |
| Social tools | Social formats | `/tools/formats` | path starts with `/tools/formats` |

Transform Images and Collage stay in **Create**.

### Routes

| Route | Screen | Layout |
| --- | --- | --- |
| `/tools/[tool]` | Start: upload a photo or pick one of your projects. | `(app)/(contained)` (centered, like `/canvas`) |
| `/tools/[tool]/[projectId]?canvas=<id>` | The tool itself. | `(app)` full-bleed (like the editor) |

- `[tool]` is one of `meme | thumbnail | banner | formats`. Any other value calls `notFound()`.
- App files:
  - `src/app/(app)/(contained)/tools/[tool]/page.tsx`
  - `src/app/(app)/tools/[tool]/[projectId]/page.tsx`
- Route groups do not change URLs. Implementation must check that Next accepts `tools/[tool]` being defined in two groups. If it does not, the start page moves to the full-bleed tree with its own centered wrapper.

### Module layout (FSD)

| Layer | Path | Contents |
| --- | --- | --- |
| entities | `src/entities/canvas/model/templates/slots.ts` | Pure slot helpers (see Domain) |
| features | `src/features/social-tools/` | Tool definitions, start-session hook, tool form, template picker, Social formats flow |
| features | `src/features/canvas-editor/` | Shared export hook and insufficient-credits modal (moved from the page), plus editor cleanup |
| views | `src/views/social-tool-start-page/`, `src/views/social-tool-page/` | Page composition |

## Domain Changes

### Persisted template slots

```ts
/** Which template placeholder an element fills. Optional; the editor ignores it. */
export type CanvasSlot = TemplateImageRole | TemplateTextRole
// 'primary-image' | 'logo' | 'headline' | 'subtitle' | 'cta' | 'top-text' | 'bottom-text'

interface CanvasElementBase {
    // ...existing fields
    slot?: CanvasSlot
}

interface CanvasDocument {
    // ...existing fields
    /** Template the document was built from (informational; tools highlight it). */
    templateId?: string
}
```

- Both fields are `.optional()` in `canvas-document.schema.ts`, so old documents load unchanged. The `AssertAssignable` guard keeps the types and schema in sync.
- `applyTemplate` sets `slot` on each bound layer's element and `templateId` on the document.
- **Slot is identity, not style:**
  - `duplicateCanvasElement` drops `slot` on the copy.
  - The patch normalizer does not accept `slot`, so `updateElement` cannot change it.
  - `resizeCanvasDocument` keeps it, because it spreads elements.
- **Redesign:**
  - Images already spread from the source, so `slot` carries over.
  - The unlocked-text path in `normalize-redesign-variant.ts` adds `slot` from `sourceText`.
  - The normalized document gets no `templateId`, since it is no longer the template.
- `extractTemplateBindings(doc)` uses slots first. Unslotted documents keep the current heuristics (largest image, texts by font size).

### Slot helpers (`templates/slots.ts`, pure)

```ts
findSlotElement(doc, slot): CanvasElement | undefined
readSlotTexts(doc): Partial<Record<TemplateTextRole, string>>
/** Re-lays out the document with another template (or size), keeping bound content. */
reapplyTemplate(doc, template, size, options?): CanvasDocument
```

`reapplyTemplate` is `applyTemplate(template, size, extractTemplateBindings(doc))`, and it also keeps the primary image's `crop`. It covers two cases in the tools: switching template, and changing format in Banner maker.

### Creative series texts

- `generateCreativeSeriesSchema` gets `texts?: { headline?, subtitle?, cta? }`, each a trimmed string of at most 200 characters.
- `GenerateCreativeSeriesUseCase` passes them to `createCreativeVariants`. It gets a new optional `texts` input that overrides texts taken from the base document.
- Billing and idempotency are unchanged.

## Tool Definitions

`src/features/social-tools/model/social-tools.ts` is the single source for the three template tools. The UI and routes read it; the Meme, Thumbnail and Banner screens are not written by hand.

```ts
interface SocialToolField {
    slot: TemplateTextRole
    label: string
    placeholder: string
    multiline?: boolean
}

interface TemplateToolDefinition {
    id: 'meme' | 'thumbnail' | 'banner'
    title: string
    description: string
    category: CanvasTemplateCategory
    defaultTemplateId: string
    /** Formats the user can choose; the first is the default. */
    presetIds: string[]
    fields: SocialToolField[]
}
```

| Tool | Templates | Formats | Fields |
| --- | --- | --- | --- |
| meme | Classic meme, Caption band | Instagram Post, Instagram Portrait | Top text, Bottom text |
| thumbnail | Big title, Label | YouTube Thumbnail | Title, Tag |
| banner | Bold overlay, Split | LinkedIn Post, X Post, Instagram Post, Instagram Portrait, Instagram Story | Headline, Subtitle, Call to action |

Social formats (`formats`) has its own flow and is not defined here.

## Screens

### Start page (`/tools/[tool]`)

- Tool title and description, the `UploadDropzone`, and "Or use one of your photos" (`ProjectSessionList`).
- **Choosing a project:** `useStartToolSession(tool)` does the following.
  1. Loads the project's canvases/images through `listProjectCanvases`.
  2. Measures the latest image with the same proxy measurement as `useProjectCanvas`.
  3. **Template tools:** builds `applyTemplate(defaultTemplate, defaultPreset, { images: { 'primary-image': photo }, texts: {} })` and creates it as a new canvas named after the tool (`createProjectCanvas`, e.g. "Meme").
  4. Navigates to `/tools/[tool]/[projectId]?canvas=<new id>`.
- **Social formats** only navigates. It creates canvases later, when the user generates.
- **Upload:** the dropzone creates the project, then the same session start runs.
- **Errors:** toasts. The canvas limit (30) shows the API message.

### Template tool page (`/tools/[tool]/[projectId]`)

The page uses `useProjectCanvas(projectId, { initialCanvasId })`, which brings autosave and undo.

**Layout**
- Header: back to the start page, the tool title, the save status, Undo/Redo, "Open in editor".
- Left: the form. Right: a live, read-only preview (the editor's renderer, `RedesignDocumentPreview`).
- Footer: Download PNG, and HD (paid; same flow as the editor).

**Form**
- **Template picker:** cards for the tool's templates, each previewed with the current content. Choosing one calls `actions.applyDocument(reapplyTemplate(...))`, which is one undo step.
- **Format select:** shown only when `presetIds.length > 1`. Uses `reapplyTemplate` at the new size.
- **Text fields:** from `fields`. Each updates the slot element's `text` with `actions.updateElement`, and the existing history coalescing makes typing one step. A field whose slot element is missing (an optional layer that was omitted) re-applies the template with the new text, so the layer appears.
- **Photo:**
  - Replace from project images (`getImageReplacePatch`).
  - Zoom, horizontal position and vertical position sliders. They edit the photo slot's `crop` (`zoomImageCrop`, and `clampImageCrop` for the focus). The preview stays read-only; drag-to-reposition is an editor feature.
- **Thumbnail only:** a title colour field, as a patch on the slot text's `fill`.

**Guards**
- If the active canvas has no slots from this tool's templates (for example, `?canvas` points to an ordinary design), show "This design wasn't made with this tool" with two buttons: "Open in editor" and "Start new".

### Social formats page (`/tools/formats/[projectId]`)

This moves the current `CreativeSeriesPanel` (a sheet in the editor) into a page.

- **Inputs:** photo picker (project images), formats (checkboxes from `CANVAS_PRESETS`), design ("Photo only" or a template), headline field (passed as `texts.headline`). The headline field appears only when a template is chosen; "Photo only" produces photo creatives, with no text slot to fill.
- **Generate:** same `requestId` idempotency and error mapping as the current page's `generateSeries`.
- **Results:** a grid. Each card has a preview, Download PNG (the preview renderer exports at artboard resolution) and "Open in editor" (`/editor/[projectId]/canvas?canvas=<id>`).

## Shared Pieces Extracted

These move out of `views/project-canvas-page` so the tools and the editor share one implementation:

- **`useCanvasExport(projectId)`** in `features/canvas-editor/model/use-canvas-export.ts`: `pending`, `exportStandard(renderer, fileName?)`, `exportHd(renderer, fileName?)`, `insufficientOpen`, `closeInsufficient`. It holds today's logic: render first, then charge; a toast per `CanvasExportError` reason; 400 "Insufficient credits" opens the modal.
- **`InsufficientCreditsModal`** in `features/canvas-editor/ui/insufficient-credits-modal.tsx`. Its markup and `data-testid` stay the same.
- **Download file names** become slug(canvas name) + `.png` (e.g. `meme.png`, `instagram-story-reel.png`). The editor keeps `canvas.png` / `canvas-hd.png` when there is no name.

## Canvas Editor Cleanup

| Area | Change |
| --- | --- |
| Toolbar | Keeps Add text, Undo, Redo, Redesign, save status, Export PNG, HD. Removes Templates, Series and Remove background (it stays in the image inspector). |
| Panels | Removes `TemplateGalleryPanel` and `CreativeSeriesPanel` from the workspace. The template gallery file is deleted. The series UI moves into the Social formats feature. |
| Text inspector | The Effects section is collapsed by default (existing `Collapsible`). Style presets stay visible. |
| Strip | Unchanged (shown with more than one canvas). |
| Contracts | `CanvasWorkspaceServices` loses `seriesCostPerFormat` and `generateSeries`. `CanvasToolbarProps` loses `onTemplates` and `onSeries`. |

## Error Handling

- **Loading:** the tool pages reuse `useProjectCanvas` load errors. They show the same `canvas-error` block as the editor.
- **API errors:** start-session failures and canvas-limit errors are shown as toasts using `apiErrorMessage`.
- **Paid actions:** HD and Social formats keep today's semantics. A failure never charges, and 400 "Insufficient credits" opens the modal.
- **Unknown tool:** an unknown `[tool]` is a 404 (`notFound()`). A foreign or missing project is a 404 from the API, shown as the load error.

## Testing

### Unit (vitest)

- `slots.test.ts`:
  - `applyTemplate` sets slots and `templateId`.
  - `readSlotTexts` round-trips.
  - `reapplyTemplate` keeps texts, photo and crop when switching template and when changing size.
  - Old documents without slots still work through the heuristics.
  - The schema round-trip keeps `slot` and `templateId`.
- `canvas-operations`: duplicate drops `slot`, and a patch cannot set `slot`.
- `normalize-redesign-variant.test.ts`: `slot` carries over for text and images.
- `create-creative-variants.test.ts` and `generate-creative-series.usecase.test.ts`: `texts.headline` overrides the base text.
- `social-tools.test.ts`: every tool definition references existing templates, presets, and slots used by its templates.

### E2E (Playwright, canvas API mocked with `tests/e2e/support/canvas-api-mock.ts`)

- `social-tools.spec.ts`:
  - **Happy path:** sidebar → Meme generator → pick a project → type the top and bottom text → the preview updates → reload keeps the text → "Open in editor" shows the same canvas.
  - **Edge case:** an unknown tool URL is a 404.
- `canvas-series.spec.ts` moves to the Social formats page: generate, open a result in the editor, insufficient credits.
- `canvas-workspace.spec.ts`: the editor toolbar has no Templates or Series buttons.
- `sidebar-navigation.spec.ts`: the Social tools items exist and are highlighted on their routes.

## Out of Scope

- Uploading extra images (logos) from a tool. Only project images are available, as before.
- New templates, fonts or formats beyond the existing ones.
- Free-form positioning in tools. That is what "Open in editor" is for.
- A server-side template catalog.

## Risks

- Removing Templates from the editor means existing users apply templates only through the tools. This was accepted as part of the simplification.
- `reapplyTemplate` resets manual layout changes made in the editor. The tools only offer it through the template and format controls, and it is one undo step.
- Adding `slot` to `CanvasElementBase` touches the schema. It is optional and ignored by the editor. Stored documents are not migrated.
