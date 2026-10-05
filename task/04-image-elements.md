# 04 · Image Elements

**Purpose**: Let users add, render, select, drag and delete image elements on the canvas, stored as `CanvasImageElement` in the domain state.
**Audience**: Implementer of task 04.
**Last Updated**: 2026-09-29

## Context

The first image source is already in the project: completed `edit_version` images (`VersionDto.imageUrl`), available from `useProjectWorkspace()` (task 01). The chat's filmstrip in `src/features/photo-editor/ui/editor-workspace.tsx` shows the same list. Uploading new images needs a backend endpoint and is task 08.

## Goal

From the Canvas tab, a user picks any completed project version and it appears on the artboard. They can click to select it, drag to move it, and delete it with a toolbar button. All of this goes through `CanvasCommand`s.

## Scope

- `src/features/canvas-editor/ui/add-image-panel.tsx`: grid of completed versions (thumbnails) from the workspace context. Clicking one dispatches `add-element` with:
  - `source: { kind: 'project-version', versionId }`, `src: imageUrl`
  - geometry fitted to at most 60% of the artboard, aspect preserved, centered
- `src/features/canvas-editor/model/use-loaded-image.ts`: small hook creating `new window.Image()` with `crossOrigin = 'anonymous'`. Returns `{ image, status: 'loading' | 'loaded' | 'error' }`. It replaces the `use-image` package, so no extra dependency.
- `src/features/canvas-editor/ui/elements/image-node.tsx`: `<KonvaImage>` bound to element geometry, `draggable`. `onDragEnd` dispatches `update-element { x, y }`. If loading fails, render a placeholder rect with an error hint.
- Selection (basic): click sets `selectedElementId` (UI state from task 02). Clicking the empty artboard or stage clears it. A plain highlight stroke is fine here. The Transformer arrives in 05.
- Toolbar "Delete" button dispatches `remove-element` for the selected element.
- Element renderer switch `ui/elements/element-node.tsx` (`switch (el.type)`) so text (06) plugs in.

## Out of Scope

- Resize and rotate handles (05). Width and height are set on add only.
- File uploads and the gallery as a source (08).
- Keyboard delete (05).
- Filters, crop, image replacement.

## Implementation Notes

- Measuring natural size: `add-element` needs the image's natural aspect. Load the image before dispatching (`HTMLImageElement.decode()`), or add with a placeholder and patch when it loads. Prefer load-then-dispatch for determinism.
- Drag coordinates: with the view transform on a parent Group, `node.x()` is already in document units. Don't divide by `viewScale` again.
- `crossOrigin='anonymous'` must be set **before** `src`, or export will fail later (09).
- Reuse `VersionDto` from `@/features/photo-editor`? Features can't import features. Instead read versions through the widget context (`@/widgets/project-workspace`) at view level and pass them in as props to `CanvasEditor`.

## Acceptance Criteria

- [ ] Clicking a version thumbnail adds a correctly proportioned image centered on the artboard.
- [ ] Dragging moves it, and the document state reflects the new `x/y` in artboard units at any window size.
- [ ] Selecting and clicking Delete removes it. Clicking empty space deselects.
- [ ] Switching to Chat and back keeps added images (state lives in the layout provider).
- [ ] A broken image URL shows a placeholder and doesn't crash the stage.
- [ ] E2E: add an image and assert the element count via a `data-testid="canvas-element-count"` debug/inspector readout (happy path). Edge case: delete with nothing selected is disabled.

## Dependencies

03.

## Risks / Edge Cases

- S3 must return `Access-Control-Allow-Origin` for `crossOrigin` images to load at all. Without it the image fails to load **in any mode**, not only at export. Check the bucket CORS before starting (see 09).
- Large originals (up to 2048 px, per `ImageProcessor.MAX_DIMENSION`) are fine. Many images at once may need `listening` optimizations later.
