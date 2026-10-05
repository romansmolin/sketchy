# 06 · Text Elements

**Purpose**: Let users add, edit, style, move and resize text on the canvas through the shared domain state.
**Audience**: Implementer of task 06.
**Last Updated**: 2026-09-29

## Context

Konva text nodes have no native editing, so the standard approach is an HTML `<textarea>` overlay positioned over the node. Fonts in this app come from `next/font` (`Geist`, `Geist_Mono` in `src/app/(editor)/layout.tsx`), which produce **hashed** family names. That is why the document stores `fontKey`, not a CSS family (overview decision 5).

## Goal

A user can add a text box, double-click to edit its content, change font, size, weight, alignment and color in an inspector, and drag, resize (width) and rotate it. All changes go through `CanvasCommand`s.

## Scope

- Toolbar "Add text" button dispatches `add-element` with a `CanvasTextElement` default: "Your text", `fontKey: 'sans'`, 64 px, centered, `#111111`, width 60% of the artboard.
- `src/features/canvas-editor/ui/elements/text-node.tsx`: `<Text>` bound to `text`, `fontFamily = resolveFont(fontKey)`, `fontSize`, `fontStyle` (from weight), `align`, `fill`, `lineHeight`, `width`. Height is auto: after render, dispatch `update-element { height }` when the measured height changes, so the Transformer box and export bounds stay correct.
- `src/features/canvas-editor/ui/text-editor-overlay.tsx`: on double-click, hide the node and render an absolutely positioned `<textarea>` over the node's client rect (account for `viewScale`, rotation, stage container offset). Commit on blur or Ctrl/Cmd+Enter, cancel on Escape. On commit, dispatch `update-element { text }`.
- `src/features/canvas-editor/ui/text-inspector.tsx`: shown when a text element is selected. Font key select, size input (8–400), bold toggle, alignment segmented control, color input. Each control dispatches `update-element`.
- `src/features/canvas-editor/model/font-registry.ts`: `resolveFont(fontKey)` reads the actual family from CSS variables (`getComputedStyle(document.documentElement).getPropertyValue('--font-geist-sans')`). A serif fallback uses a system stack (e.g. `Georgia, serif`), so no new font download.
- Transformer config for text (from 05): horizontal anchors only. On `transformend`, set `width = node.width() * scaleX`, reset scale, and **keep `fontSize` unchanged**.

## Out of Scope

- Rich text (mixed styles in one box), text on paths, letter spacing, shadows, outlines.
- Custom or uploaded fonts, Google Fonts picker.
- Auto-fit text to box.

## Implementation Notes

- Font loading: wait for `document.fonts.ready` before the first render of text, and redraw the layer (`layer.batchDraw()`) after it resolves. Otherwise metrics are measured with a fallback font.
- The `--font-geist-*` variables are defined on `<body>` via `geistSans.variable` in `src/app/(editor)/layout.tsx`. Read from `document.body`, not `documentElement`.
- The textarea overlay must disable the canvas keyboard shortcuts from 05. The target check already covers this.
- Inspector inputs: dispatch on change for selects and toggles, and debounce numeric and color inputs, so autosave (07) isn't spammed.

## Acceptance Criteria

- [ ] Add text → visible default text centered on the artboard.
- [ ] Double-click → edit in place → blur commits. Escape reverts.
- [ ] Changing font key, size, bold, alignment and color updates the render and the document.
- [ ] Horizontal resize changes wrapping width without scaling glyphs.
- [ ] Text renders with Geist (not a fallback) after reload.
- [ ] E2E: add text, edit content via the overlay, assert the new text is in the persisted document through `GET /api/projects/{id}/canvas` once 07 lands (happy path). An empty text commit either reverts to the previous value or removes the element. Decide and assert (edge case).

## Dependencies

05 (Transformer and normalization infrastructure).

## Risks / Edge Cases

- Overlay positioning with rotation: rotate the textarea with CSS `transform: rotate(deg)` and `transform-origin: top left`.
- Very long text can grow the height past the artboard. Allow it (clipped on export), don't block.
- Hashed `next/font` names differ between builds. Never persist them (this is enforced by the schema only allowing `fontKey`).
