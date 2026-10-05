# 09 · PNG Export

**Purpose**: Export the canvas artboard as a PNG, including high-resolution output via `pixelRatio`, with safe handling of fonts, image loading and CORS.
**Audience**: Implementer of task 09.
**Last Updated**: 2026-09-29

## Context

The Chat tab downloads through a server proxy (`src/app/api/projects/[id]/versions/[versionId]/download/route.ts`). Canvas output only exists in the browser, so export is client-side through Konva.

Images are public S3 URLs, which are cross-origin. A canvas containing cross-origin images that were loaded without CORS is "tainted", and `toDataURL`/`toBlob` throws `SecurityError`.

## Goal

An "Export PNG" button downloads exactly the artboard (not the whole viewport) at the chosen size. The default is 1×, the artboard's native px. A 2× option is also offered. Failures show clear messages and never leave the editor in a broken state.

## Scope

- `src/features/canvas-editor/model/export-canvas.ts`: `exportCanvasPng(stage, doc, { scale }) → Promise<Blob>`:
  1. Clear selection and hide the Transformer layer and any overlay/hint layers.
  2. `await document.fonts.ready` and make sure all image elements report `loaded` (reuse `use-loaded-image` status via a registry, or re-await `img.decode()`).
  3. Compute the artboard's rect in stage coordinates `{ x, y, width: doc.width * viewScale, height: doc.height * viewScale }` and call `stage.toBlob({ ...rect, pixelRatio: scale / viewScale, mimeType: 'image/png' })`.
  4. Restore the hidden layers and selection.
- Cap output dimensions (for example a 8192 px longest side, and browser canvas area limits). Reduce `scale` or block with a message when it's exceeded.
- Download: `URL.createObjectURL(blob)` + a temporary `<a download="canvas-{projectName}.png">`, then revoke the URL. Same DOM pattern as `useEditor.download`.
- Toolbar button with a small menu (1× / 2×) and a loading state. `data-testid="canvas-export"`.
- Errors via `sonner` toasts:
  - `SecurityError` → "Some images can't be exported (cross-origin). Try re-adding them."
  - Image load error → identify the element.
  - Size too large.

## Out of Scope

- Paid HD export and watermark (11).
- JPEG/WebP/PDF/SVG export.
- Server-side rendering.

## Implementation Notes

- **CORS prerequisite (blocking):** the S3 bucket must send `Access-Control-Allow-Origin` for the app origins (prod plus `http://localhost:3000`) on GET. The CORS config is **not in the repo** (infrastructure). Verify it and document it in `docs/llm/setup-and-commands.md` if needed. Fallback if bucket CORS can't be changed: a same-origin image proxy route restricted to this project's own keys (similar to the download route's `fetch(upstream)` streaming), with canvas `src` pointing at it. This adds server bandwidth.
- All images must be loaded with `crossOrigin='anonymous'` from the start (task 04). Browser caches of non-CORS responses can still taint. Add a cache-busting query to `src` for canvas loads if needed.
- Remember that `pixelRatio` multiplies the stage's current scale. Because of the view transform, the effective ratio is `scale / viewScale` (decision 6 in the overview).

## Acceptance Criteria

- [ ] Exported PNG at 1× is exactly `doc.width × doc.height` px. At 2× it's double.
- [ ] Export contains no selection handles or UI overlays, and text uses the right font.
- [ ] Export works with version images and uploaded images (bucket CORS configured).
- [ ] A forced CORS failure shows the specific toast, and the editor remains usable.
- [ ] E2E: click Export and assert that a download event fires with a `.png` filename (happy path). With a route-mocked image returning no CORS headers, the error toast appears (edge case).

## Dependencies

04, 06 (fonts and text measurement). 07 is recommended so exports come from a persisted state.

## Risks / Edge Cases

- Safari canvas area limits (about 16.7 MP) can fail silently at 2× on big artboards. Check the result blob's size and dimensions.
- Rotated elements that extend beyond the artboard are clipped to the artboard rect. This is intended.
- Fonts not yet loaded when the user exports immediately after opening. Step 2 handles it.
