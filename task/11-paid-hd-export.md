# 11 · Paid HD Export and Watermark (Follow-up)

**Purpose**: Make canvas editing free, add a watermark to standard exports, and charge credits for a clean HD export.
**Audience**: Implementer of task 11, product owner.
**Last Updated**: 2026-09-29

## Context

This comes from the earlier product decision: editing on the canvas is free, and the paid feature is a watermark-free HD export.

Credits follow a strict pattern in `ApplyEditUseCase`:

1. check the balance with `creditRepo.getOrCreateBalance`,
2. do the work,
3. only then call `creditRepo.spendCredits`.

Prices live in `src/shared/config/edit-pricing.config.ts`. `credit_transaction` has one nullable `@unique` FK per billable entity (`generationId`, `editVersionId`, `paymentTokenId`).

## Goal

- Free export (task 09, 1×) carries a visible watermark.
- "Export HD (2×/4×, no watermark)" costs N credits per export. It's charged once, and a failed export charges nothing.

## Scope

- Pricing constant `CANVAS_HD_EXPORT_COST_CREDITS` in a new `src/shared/config/canvas-pricing.config.ts` (or in `edit-pricing.config.ts`, to follow existing placement).
- Watermark: a Konva layer rendered **only during free export** (logo via `src/shared/components/logo`, or "UseSketch" text, bottom-right, semi-transparent).
- Model `canvas_export` (id, projectId, userId, scale, status, costCredits, createdAt) plus a `canvasExportId String? @unique` FK on `credit_transaction`. This follows the existing one-FK-per-entity pattern, and a new migration is needed.
- `POST /api/projects/[id]/canvas/exports` → `CreateCanvasExportUseCase`: ownership, balance check, create `canvas_export` as `processing`, return `{ exportId }`.
- `POST /api/projects/[id]/canvas/exports/[exportId]/complete`: marks it `completed` and spends credits, idempotent on `exportId`. The client calls it after the blob is generated successfully.
- Insufficient-credits handling: reuse the existing modal UX from `editor-chat.tsx` (400 `Insufficient credits`).

## Out of Scope

- Subscriptions and plan tiers.
- Server-side rendering of the export (see risk).

## Implementation Notes

- This design is **client-trust**: the client renders the HD blob, so a determined user could skip the paywall by removing the watermark layer in devtools. For a tamper-proof version, render on the server: either Konva-node + `canvas` npm (heavy native dependency, poor fit for Vercel), or composite with `sharp` using SVG for text. That needs a server renderer of `CanvasDocument` that matches the client output. **The product must decide**; client-trust is proposed for the first release.
- Charge on `complete`, not on create, so a failed render isn't billed. Rate-limit creates per user to stop "create and never complete" abuse (or expire `processing` rows).

## Acceptance Criteria

- [ ] Free export has a watermark. HD export doesn't and is 2× or 4× the size.
- [ ] HD export deducts credits exactly once per export, including double-clicks and retries.
- [ ] Insufficient balance opens the buy-credits modal and produces no file.
- [ ] A failed render (for example a CORS error) produces no charge.
- [ ] Wallet transaction history shows "Canvas HD export".
- [ ] E2E: HD export with enough credits → download plus lower balance (happy path). With 0 credits → modal and no download (edge case).

## Dependencies

09.

## Risks / Edge Cases

- A client-side paywall can be bypassed (see notes). Record the decision.
- Changing `credit_transaction` touches payment and credits. Per `CLAUDE.md`, get the maintainer to confirm before implementing.
