# 03 · Canvas Foundation (react-konva)

**Purpose**: Mount a react-konva Stage in the Canvas tab that renders an empty `CanvasDocument` artboard and scales to fit its container.
**Audience**: Implementer of task 03.
**Last Updated**: 2026-09-29

## Context

Task 01 creates `/editor/[projectId]/canvas` with a placeholder `ProjectCanvasPage`. Task 02 provides `CanvasDocument` and its provider. This task adds the rendering engine and the editor shell. No elements are rendered yet.

## Goal

The Canvas tab shows the artboard at the document's aspect ratio. It is fitted and centered in the available space, re-fits on resize, and sits in an editor layout with a toolbar area ready for later tasks.

## Scope

- Add the `konva` and `react-konva` dependencies. **This needs maintainer approval first** (`CLAUDE.md`: no new deps without approval). Use a `react-konva` major compatible with React 19.2.3.
- New feature `src/features/canvas-editor/`:
  - `ui/canvas-editor.tsx`: layout with a top toolbar (empty slots), the stage viewport and a right inspector panel (empty).
  - `ui/canvas-stage.tsx` (`'use client'`): `<Stage>` → `<Layer name="artboard">` (background `Rect` of `doc.width × doc.height` using `doc.background`) → element layer (empty for now).
  - `ui/canvas-stage.lazy.tsx`: `next/dynamic(() => import('./canvas-stage'), { ssr: false })`.
  - `model/use-fit-to-container.ts`: `ResizeObserver` on the viewport div. Computes `viewScale = min(availW / doc.width, availH / doc.height)` with padding, sets Stage `width/height` to the container size, and offsets the artboard to center it.
  - `index.ts` public API (`CanvasEditor`).
- Mount `CanvasDocumentProvider` in the workspace layout (`src/widgets/project-workspace/`). For now it's initialized with `createDefaultDocument()`. Task 07 replaces this with the loaded document.
- `ProjectCanvasPage` renders `CanvasEditor`.

## Out of Scope

- Image and text elements, selection (04–06).
- Persistence (07), export (09).
- Zoom and pan controls beyond auto-fit (future).

## Implementation Notes

- Keep the view transform separate from document units. Apply `viewScale` and offset on a wrapping `<Group>` (or Stage `scale`/`x`/`y`) so element geometry stays in artboard pixels (decision 6 in the overview).
- Konva imports `canvas` in Node. The `ssr: false` dynamic import is required, and route pages must never import `canvas-stage.tsx` directly.
- Styling: match the `(editor)` dark theme (`bg-neutral-950`, `border-neutral-800`) used in `editor-workspace.tsx`.
- React Compiler is enabled (`next.config.ts`). Make sure refs to Konva nodes are not memoized incorrectly, and test resize and re-render.
- Add `data-testid="canvas-editor"` and `data-testid="canvas-stage"` (on the container div) for e2e.

## Acceptance Criteria

- [ ] `/editor/{id}/canvas` renders a white 1080×1080 artboard fitted to the viewport with no hydration warnings.
- [ ] Resizing the browser window re-fits the artboard without distortion.
- [ ] `npm run build` succeeds, and there is no server-bundle error about the `canvas` module.
- [ ] Switching Chat ↔ Canvas doesn't remount `CanvasDocumentProvider` (state preserved; verified in 04).
- [ ] E2E: canvas tab shows `canvas-stage` (happy path), and the canvas route for a foreign project shows the not-found state (edge case).

## Dependencies

01, 02.

## Risks / Edge Cases

- `ResizeObserver` can fire at 0×0 while the container is hidden. Guard against division by zero.
- HiDPI: Konva uses `devicePixelRatio` for crispness automatically. Don't double-scale.
- Tall portrait documents on short screens: the fit must use both axes.
