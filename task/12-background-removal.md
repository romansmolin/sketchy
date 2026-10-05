# 12 · Background Removal Smart Tool (Follow-up)

**Purpose**: Add a paid "Remove background" action for image elements on the canvas, powered by a dedicated external API.
**Audience**: Implementer of task 12, product owner.
**Last Updated**: 2026-09-29

## Context

This comes from the earlier product decision: background removal is the first smart tool, uses a dedicated external API (not a Gemini prompt), and is charged per use.

Chat already offers a "Remove background" quick chip (`QUICK_CHIPS` in `src/features/photo-editor/ui/editor-chat.tsx`). It goes through Gemini, returns a white background rather than transparency, and costs `EDIT_COST_CREDITS`.

The adapter pattern to copy is `IImageEditProvider` → `GeminiImageEditProvider` (`src/entities/edit-project/api/server/`), bound by a string token in `container.server.ts`.

## Goal

With an image element selected, the user clicks "Remove background (N credits)". The server produces a transparent PNG, saves it as a project asset, and the element's `src` is replaced through an `update-element` command. The original is kept for revert.

## Scope

- Interface `IBackgroundRemovalProvider { removeBackground(input: { buffer, mimeType }): Promise<{ buffer, mimeType: 'image/png' }> }` in `src/entities/canvas/api/server/interfaces/`.
- Adapter `src/entities/canvas/api/server/adapters/<provider>-background-removal.provider.ts`, bound as `'IBackgroundRemovalProvider'`. **The provider must be chosen** (remove.bg, or a model on Replicate). The API key comes from an env var, is server-only and is never logged.
- `RemoveBackgroundUseCase`:
  1. ownership check
  2. verify `src` belongs to the project (same rule as 07)
  3. balance check
  4. fetch the source
  5. call the provider
  6. `LocalStorage.saveProjectAsset` (from 08)
  7. spend credits after success
  8. return `{ url, assetKey }`
- Credits: `BG_REMOVAL_COST_CREDITS` in pricing config. The transaction links through a new `canvas_asset`-style row or the `reason` text. Align with the approach chosen in 11.
- Route `POST /api/projects/[id]/canvas/remove-background` with body `{ elementId, src }`.
- UI: a button in the image inspector with loading state, disabled when the balance is too low. On success, dispatch `update-element { src, source: { kind: 'upload', assetKey } }`, keeping `previousSrc` in UI state for a one-click "Revert".

## Out of Scope

- Object removal (inpainting) and upscale. These are later smart tools on the same adapter pattern.
- Replacing the chat's Gemini-based chip.

## Implementation Notes

- The server fetches `src`. The ownership check is required to avoid SSRF.
- The output PNG with alpha must keep the element geometry. Only `src` changes.
- Timeouts: external APIs can take several seconds, so use a clear timeout plus an error toast with no charge.

## Acceptance Criteria

- [ ] Removing the background replaces the image with a transparent version on the canvas, and it persists after reload.
- [ ] Credits are deducted once per successful call. Provider errors or timeouts cost nothing.
- [ ] Revert restores the original image.
- [ ] Foreign or unowned `src` → 400/404, and the provider is not called.
- [ ] E2E with the provider route mocked: happy path swaps the image and lowers the balance. With insufficient credits the modal shows and no call is made (edge case).

## Dependencies

04, 07, 08 (asset storage helper). Pricing and transaction approach aligned with 11.

## Risks / Edge Cases

- New external integration, secret and cost. Per `CLAUDE.md`, this needs explicit maintainer approval (provider, pricing, env var names).
- Provider image size limits: downscale inputs over the limit with `sharp` first.
