# 05 · Selection and Transformations

**Purpose**: Add generic `Konva.Transformer`-based selection, resize and rotate, keyboard delete, and geometry normalization for every element type.
**Audience**: Implementer of task 05.
**Last Updated**: 2026-09-29

## Context

Task 04 gives basic click-selection and dragging for images. This task adds the shared transform layer that image elements (now) and text elements (06) rely on. Normalization keeps the domain model free of Konva `scaleX/scaleY` (overview decision 6).

## Goal

A selected element shows Transformer handles. Resizing and rotating update `width/height/rotation` in the document with `scale` reset to 1. Delete/Backspace removes the selection, and Escape or a click on empty space deselects.

## Scope

- `src/features/canvas-editor/ui/selection-transformer.tsx`: one `<Transformer>` on a top overlay layer. It attaches to the node whose `id` matches `selectedElementId` (look up via `stage.findOne('#' + id)` in an effect when selection changes), and detaches when there is no selection.
- Per-type Transformer config via a small map:
  - image: `keepRatio: true` by default (Shift frees it), all anchors, rotation on.
  - text: only middle-left and middle-right anchors (width change → wrapping), rotation on. Wired in 06.
- `onTransformEnd` normalization in `src/features/canvas-editor/model/normalize-transform.ts`:
  - `width = max(MIN, node.width() * |scaleX|)`, `height = max(MIN, node.height() * |scaleY|)`, reset `scaleX/scaleY` to 1, read `x/y/rotation`, then dispatch a single `update-element`.
  - `boundBoxFunc` rejects boxes smaller than `MIN` (e.g. 8 px) so the element can't flip or collapse.
- Keyboard handler `model/use-canvas-shortcuts.ts`, active only while the canvas tab has focus:
  - `Delete`/`Backspace` → `remove-element`
  - `Escape` → deselect
  - arrow keys nudge 1 px (Shift: 10 px)
- Selecting an element via the inspector (future) or by click both go through the same `selectElement(id | null)`.

## Out of Scope

- Multi-select, rubber-band selection, grouping.
- Snapping, guides, rotation snapping.
- Undo/redo.

## Implementation Notes

- The Transformer reads node attrs while the user drags and must not dispatch on every `transform` event. Dispatch only on `transformend` and `dragend`, so a gesture creates one command. That keeps autosave (07) and future history cheap.
- Rotation: Konva rotates around the top-left origin by default. Keep that convention in the domain model (`x/y` = top-left before rotation) and document it in `types.ts`.
- Keyboard: ignore events whose target is an `input`, `textarea` or `contentEditable`. Chat and the text editor overlay (06) must keep Backspace.
- React Compiler: attaching Transformer nodes happens imperatively in `useEffect`. Verify it re-attaches after element re-render.

## Acceptance Criteria

- [ ] Resizing an image keeps its aspect by default, and the document stores the new width/height with no scale fields.
- [ ] Rotation persists and renders the same after reload (checked once 07 lands).
- [ ] An element can't be resized below `MIN` or flipped negative.
- [ ] Delete/Backspace removes the selected element. Typing Backspace in the chat textarea or the text editor doesn't.
- [ ] Escape and empty-click deselect and hide the handles.
- [ ] E2E: select, press Delete, element count decreases (happy path). Backspace in a focused input doesn't delete the element (edge case).

## Dependencies

04.

## Risks / Edge Cases

- Selection points at an element that was just removed: the Transformer must detach without errors.
- A stale Transformer after a document replacement (load from server in 07) should clear selection when its id no longer exists.
- Nudge keys shouldn't scroll the page (`preventDefault` only when an element is selected).
