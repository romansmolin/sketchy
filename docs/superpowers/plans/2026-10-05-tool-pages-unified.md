# Unified Tool Pages Implementation Plan

**Purpose**: Step-by-step plan for one shared page frame and clear pricing across Meme generator, Thumbnail maker, Banner maker, Social formats and Collage.
**Audience**: Developers and LLM agents executing the plan.
**Last Updated**: 2026-10-05

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the five tools the same layout: settings on the left, preview on the right, an action bar at the bottom, and the balance in the header. Every action shows what it costs: "Free", or the cost plus the balance before and after.

**Architecture:** A new widget `src/widgets/tool-shell` holds the frame plus the pricing components. Pricing logic is a pure function (`describePrice`). Pages keep their logic and only move their JSX into the shell's `settings` / `preview` / `actions` slots. `useCreditBalance` gains `isLoaded`, so prices don't flash "insufficient" while the balance loads.

**Tech Stack:**
- Next.js 16 App Router, React, TypeScript, Tailwind
- lucide-react
- vitest, Playwright

**Spec:** `docs/superpowers/specs/2026-10-05-tool-pages-unified-design.md`

## Global Constraints

- Code style: 4-space indent, single quotes, no semicolons, print width about 120. Never run bare `prettier --write`.
- No commits unless the user asks. "Checkpoint" steps only verify.
- No new npm dependencies.
- Prices come only from `src/shared/config/canvas-pricing.config.ts` (`CANVAS_HD_EXPORT_COST_CREDITS`, `CANVAS_SERIES_COST_PER_FORMAT_CREDITS`) and `src/shared/config/edit-pricing.config.ts` (`COLLAGE_COST_CREDITS`). Never use literals.
- Keep every existing `data-testid` that e2e specs use, unless this plan replaces it explicitly.
- FSD: `widgets` may import `features` and `shared`; `features` must not import `widgets`. Pages (`views`) compose widgets and features.
- Number format: `toLocaleString('en-US')`.
- The dev server for e2e runs on `http://localhost:3000`. Start it with `npm run dev` if `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/auth` is not `200`.

## Review Focus

- **Balance not loaded yet:** no red "insufficient" line and no "you have 0". Covered: Task 1 `describePrice(5, null)` gives `loading`, and pages pass `isLoaded ? balance : null`.
- **Balance exactly equal to the cost:** affordable with "after 0", not red. Covered: Task 1 unit test.
- **Credits short:** the button still works (the server is the gate) and the line shows "Top up →" to `/wallet`. Covered: Task 3 e2e with the balance route mocked to 1.
- **Narrow screens:** the action bar wraps and the settings column scrolls, with no horizontal page scroll. Covered: Task 6 manual check at 390 px.
- **Collage layout mode stays free and has no cost line in red, even with 0 credits.** Covered: Task 4 e2e asserts `data-state="free"`.

---

## File Map

| Path | Task | Responsibility |
| --- | --- | --- |
| `src/features/credit-balance/model/use-credit-balance.ts` | 1 | `isLoaded` |
| `src/widgets/tool-shell/model/price.ts` (+ test) | 1 | `describePrice`, `formatCredits` |
| `src/widgets/tool-shell/ui/{price-tag,price-summary,balance-chip,tool-action,tool-shell}.tsx` | 1 | Frame and pricing UI |
| `src/widgets/tool-shell/index.ts` | 1 | Public API |
| `src/views/social-tool-page/ui/template-tool-page.tsx` | 2 | Meme / Thumbnail / Banner on `ToolShell` |
| `src/features/social-tools/model/use-social-formats.ts` | 3 | Social formats state (moved out of the component) |
| `src/features/social-tools/ui/social-formats-settings.tsx`, `social-formats-preview.tsx` | 3 | Split of `social-formats-tool.tsx` (deleted) |
| `src/views/social-tool-page/ui/social-formats-page.tsx` | 3 | Formats page on `ToolShell` |
| `src/views/social-tool-page/ui/social-tool-frame.tsx` | 3 | Deleted |
| `src/features/collage/ui/collage-settings.tsx`, `collage-preview.tsx` | 4 | Split of `collage-controls.tsx` (deleted) |
| `src/views/collage-page/ui/collage-page.tsx` | 4 | Collage on `ToolShell` |
| `src/app/(app)/collage/page.tsx` | 4 | Route moved out of `(contained)` |
| `src/features/social-tools/model/social-tools.ts` | 5 | `pricing` per tool |
| `src/views/social-tool-start-page/ui/social-tool-start-page.tsx` | 5 | Balance chip and pricing line |
| `tests/e2e/specs/{social-tools,social-formats,collage,sidebar-navigation}.spec.ts` | 2–5 | E2E |

---

### Task 1: The `tool-shell` widget and the balance loading flag

**Files:**
- Modify: `src/features/credit-balance/model/use-credit-balance.ts`
- Create: `src/widgets/tool-shell/model/price.ts`, `src/widgets/tool-shell/model/price.test.ts`
- Create: `src/widgets/tool-shell/ui/price-tag.tsx`, `price-summary.tsx`, `balance-chip.tsx`, `tool-action.tsx`, `tool-shell.tsx`
- Create: `src/widgets/tool-shell/index.ts`

**Interfaces:**
- Produces:

```ts
export type PriceState =
    | { kind: 'free' }
    | { kind: 'loading'; cost: number }
    | { kind: 'affordable'; cost: number; balance: number; after: number }
    | { kind: 'insufficient'; cost: number; balance: number; missing: number }
export function describePrice(cost: number, balance: number | null): PriceState
export function formatCredits(value: number): string
export function PriceTag(props: { cost: number }): JSX.Element
export function PriceSummary(props: { label: string; cost: number; balance: number | null; className?: string }): JSX.Element
export function BalanceChip(props: { balance: number | null }): JSX.Element
export function ToolAction(props: { label: string; cost: number; balance: number | null; hint?: ReactNode; children: ReactNode }): JSX.Element
export function ToolShell(props: ToolShellProps): JSX.Element
// useCreditBalance(): { balance: number; isLoaded: boolean; refreshBalance(): Promise<void> }
```

- [ ] **Step 1: Write the failing test** `src/widgets/tool-shell/model/price.test.ts`

```ts
import { describe, expect, it } from 'vitest'
import { describePrice, formatCredits } from './price'

describe('describePrice', () => {
    it('zero cost is free, whatever the balance', () => {
        expect(describePrice(0, null)).toEqual({ kind: 'free' })
        expect(describePrice(0, 0)).toEqual({ kind: 'free' })
    })

    it('an unknown balance only shows the cost', () => {
        expect(describePrice(5, null)).toEqual({ kind: 'loading', cost: 5 })
    })

    it('enough credits shows the balance after', () => {
        expect(describePrice(12, 100)).toEqual({ kind: 'affordable', cost: 12, balance: 100, after: 88 })
    })

    it('a balance equal to the cost is affordable', () => {
        expect(describePrice(15, 15)).toEqual({ kind: 'affordable', cost: 15, balance: 15, after: 0 })
    })

    it('too few credits says how many are missing', () => {
        expect(describePrice(12, 4)).toEqual({ kind: 'insufficient', cost: 12, balance: 4, missing: 8 })
    })
})

describe('formatCredits', () => {
    it('groups thousands', () => {
        expect(formatCredits(49785)).toBe('49,785')
    })
})
```

- [ ] **Step 2: Run it.** `npx vitest run src/widgets/tool-shell`. Expected: FAIL, `Cannot find module './price'`.

- [ ] **Step 3: Implement** `src/widgets/tool-shell/model/price.ts`:

```ts
export type PriceState =
    | { kind: 'free' }
    /** Balance not loaded yet: show only the cost. */
    | { kind: 'loading'; cost: number }
    | { kind: 'affordable'; cost: number; balance: number; after: number }
    | { kind: 'insufficient'; cost: number; balance: number; missing: number }

/** What an action costs against the balance. `balance` null = not loaded yet; cost 0 = free. */
export function describePrice(cost: number, balance: number | null): PriceState {
    if (cost <= 0) return { kind: 'free' }
    if (balance === null) return { kind: 'loading', cost }
    if (balance >= cost) return { kind: 'affordable', cost, balance, after: balance - cost }
    return { kind: 'insufficient', cost, balance, missing: cost - balance }
}

export function formatCredits(value: number): string {
    return value.toLocaleString('en-US')
}
```

Run: `npx vitest run src/widgets/tool-shell`. Expected: 6 passed.

- [ ] **Step 4: Balance loading flag.** Replace `use-credit-balance.ts` with:

```ts
import { useCallback, useEffect, useState } from 'react'
import { getCreditBalance } from '../api/client/services/credit.service'

export function useCreditBalance() {
    const [balance, setBalance] = useState(0)
    /** False until the first successful load (`balance` is 0 before that, not a real value). */
    const [isLoaded, setIsLoaded] = useState(false)

    const refreshBalance = useCallback(async () => {
        try {
            const { balance: nextBalance } = await getCreditBalance()
            setBalance(nextBalance)
            setIsLoaded(true)
        } catch (error) {
            console.error('Failed to load credit balance:', error)
        }
    }, [])

    useEffect(() => {
        void refreshBalance()
    }, [refreshBalance])

    return {
        balance,
        isLoaded,
        refreshBalance,
    }
}
```

- [ ] **Step 5: UI components.**

`ui/price-tag.tsx`:

```tsx
import { Zap } from 'lucide-react'
import { formatCredits } from '../model/price'

/** "Free" or "⚡ N" inside a button; readable on filled and outline buttons. */
export function PriceTag({ cost }: { cost: number }) {
    return (
        <span
            className="inline-flex items-center gap-0.5 rounded-full border border-current/25 px-1.5 text-[11px] leading-4 font-semibold tabular-nums"
            data-testid="price-tag"
        >
            {cost > 0 ? (
                <>
                    <Zap className="size-3" aria-hidden />
                    {formatCredits(cost)}
                </>
            ) : (
                'Free'
            )}
        </span>
    )
}
```

`ui/price-summary.tsx`:

```tsx
import Link from 'next/link'
import { cn } from '@/shared/lib/css/utils'
import { describePrice, formatCredits } from '../model/price'

interface PriceSummaryProps {
    label: string
    cost: number
    /** Null while the balance is loading. */
    balance: number | null
    className?: string
}

/** One line that says what an action costs and what the balance will be. */
export function PriceSummary({ label, cost, balance, className }: PriceSummaryProps) {
    const state = describePrice(cost, balance)
    return (
        <p
            data-testid="price-summary"
            data-state={state.kind}
            className={cn('text-xs', state.kind === 'insufficient' ? 'text-destructive' : 'text-muted-foreground', className)}
        >
            <span className="font-medium text-foreground">{label}</span>
            {' · '}
            {state.kind === 'free' ? 'Free' : `⚡ ${formatCredits(state.cost)}`}
            {state.kind === 'affordable'
                ? ` · you have ${formatCredits(state.balance)} · after ${formatCredits(state.after)}`
                : null}
            {state.kind === 'insufficient' ? (
                <>
                    {` · you have ${formatCredits(state.balance)} — need ${formatCredits(state.missing)} more · `}
                    <Link href="/wallet" className="font-medium underline underline-offset-2" data-testid="price-top-up">
                        Top up →
                    </Link>
                </>
            ) : null}
        </p>
    )
}
```

`ui/balance-chip.tsx`:

```tsx
import Link from 'next/link'
import { Zap } from 'lucide-react'
import { formatCredits } from '../model/price'

/** Header balance; opens the wallet. */
export function BalanceChip({ balance }: { balance: number | null }) {
    return (
        <Link
            href="/wallet"
            title="Your credits — top up"
            data-testid="balance-chip"
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors hover:bg-accent"
        >
            <Zap className="size-3.5 text-primary" aria-hidden />
            {balance === null ? '…' : formatCredits(balance)}
        </Link>
    )
}
```

`ui/tool-action.tsx`:

```tsx
import type { ReactNode } from 'react'
import { PriceSummary } from './price-summary'

interface ToolActionProps {
    label: string
    cost: number
    balance: number | null
    /** Extra helper line under the price (e.g. "Fill 2 more slots"). */
    hint?: ReactNode
    /** The action button(s). */
    children: ReactNode
}

/** An action in the bottom bar: its price summary above its button. */
export function ToolAction({ label, cost, balance, hint, children }: ToolActionProps) {
    return (
        <div className="flex min-w-0 flex-col items-stretch gap-1 sm:items-end" data-testid="tool-action">
            <PriceSummary label={label} cost={cost} balance={balance} />
            {hint ? <div className="text-xs text-muted-foreground">{hint}</div> : null}
            {children}
        </div>
    )
}
```

`ui/tool-shell.tsx`:

```tsx
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { BalanceChip } from './balance-chip'

export interface ToolShellProps {
    title: string
    description?: string
    backHref?: string
    /** Extra header controls (undo/redo, open in editor). The balance chip is always shown. */
    headerActions?: ReactNode
    /** Left column. */
    settings: ReactNode
    /** Right column (preview / result). */
    preview: ReactNode
    /** Sticky bottom bar, usually `ToolAction`s. */
    actions?: ReactNode
    /** Null while loading. */
    balance: number | null
    'data-testid'?: string
}

/** Shared frame of every creation tool: settings | preview, with prices in the action bar. */
export function ToolShell({
    title,
    description,
    backHref,
    headerActions,
    settings,
    preview,
    actions,
    balance,
    'data-testid': testId = 'tool-shell',
}: ToolShellProps) {
    return (
        <div className="flex h-svh min-h-0 flex-col overflow-hidden md:h-[calc(100svh-1rem)]" data-testid={testId}>
            <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-3 py-2">
                {backHref ? (
                    <Link
                        href={backHref}
                        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                        data-testid="tool-back"
                    >
                        <ArrowLeft className="size-4" aria-hidden />
                        Back
                    </Link>
                ) : null}
                <div className="min-w-0">
                    <h1 className="truncate text-sm font-semibold">{title}</h1>
                    {description ? <p className="truncate text-xs text-muted-foreground">{description}</p> : null}
                </div>
                <div className="ml-auto flex items-center gap-2">
                    {headerActions}
                    <BalanceChip balance={balance} />
                </div>
            </header>
            <div className="flex min-h-0 flex-1 flex-col md:flex-row">
                <aside
                    className="max-h-[50%] shrink-0 overflow-y-auto border-b border-border p-4 md:max-h-none md:w-96 md:border-r md:border-b-0"
                    data-testid="tool-settings"
                >
                    {settings}
                </aside>
                <section className="relative min-h-0 min-w-0 flex-1 overflow-auto bg-muted" data-testid="tool-preview">
                    {preview}
                </section>
            </div>
            {actions ? (
                <footer
                    className="flex shrink-0 flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-end sm:gap-x-8"
                    data-testid="tool-actions"
                >
                    {actions}
                </footer>
            ) : null}
        </div>
    )
}
```

`index.ts`:

```ts
export { describePrice, formatCredits } from './model/price'
export type { PriceState } from './model/price'
export { BalanceChip } from './ui/balance-chip'
export { PriceSummary } from './ui/price-summary'
export { PriceTag } from './ui/price-tag'
export { ToolAction } from './ui/tool-action'
export { ToolShell } from './ui/tool-shell'
export type { ToolShellProps } from './ui/tool-shell'
```

- [ ] **Step 6: Verify.**

Run: `npx vitest run && npx tsc --noEmit && npx eslint src/widgets/tool-shell src/features/credit-balance`
Expected: all pass; lint has 0 errors.

---

### Task 2: Meme / Thumbnail / Banner on `ToolShell`

**Files:**
- Modify: `src/views/social-tool-page/ui/template-tool-page.tsx`
- Test: `tests/e2e/specs/social-tools.spec.ts`

**Interfaces:**
- Consumes: `ToolShell`, `ToolAction`, `PriceTag` (`@/widgets/tool-shell`), `useCreditBalance().isLoaded`.
- Produces: page test ids `social-tool` (shell root), `social-tool-download`, `social-tool-hd`, `social-tool-open-editor`, `social-tool-foreign`.

- [ ] **Step 1: Write the failing e2e.** In `social-tools.spec.ts`, inside the meme test, right after `expect(posts).toHaveLength(1)` and before filling the fields, add:

```ts
        // Every action shows its price; the balance is in the header.
        await expect(page.locator('[data-testid="balance-chip"]')).toBeVisible()
        const summaries = page.locator('[data-testid="tool-actions"] [data-testid="price-summary"]')
        await expect(summaries.nth(0)).toHaveAttribute('data-state', 'free')
        await expect(summaries.nth(0)).toContainText('Download PNG · Free')
        await expect(summaries.nth(1)).toContainText('HD export · ⚡ 5')
```

- [ ] **Step 2: Run it.** `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/social-tools.spec.ts -g meme --workers=1`. Expected: FAIL (no `balance-chip`).

- [ ] **Step 3: Rewrite the page body.** In `template-tool-page.tsx`:
  - Replace the `SocialToolFrame` import with `import { PriceTag, ToolAction, ToolShell } from '@/widgets/tool-shell'`.
  - Change `const { refreshBalance } = useCreditBalance()` to `const { balance, isLoaded, refreshBalance } = useCreditBalance()` and add `const shownBalance = isLoaded ? balance : null`.
  - Delete the `CANVAS_HD_EXPORT_COST_CREDITS` usage in the HD label (the price now comes from `ToolAction`/`PriceTag`), but keep the import for `cost`.
  - Replace the foreign-guard return with:

```tsx
        return (
            <ToolShell
                title={tool.title}
                description={tool.description}
                backHref={toolHref(tool.id)}
                balance={shownBalance}
                data-testid="social-tool"
                settings={<p className="text-sm text-muted-foreground">Nothing to edit here.</p>}
                preview={
                    <div
                        className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center"
                        data-testid="social-tool-foreign"
                    >
                        <p className="text-sm text-muted-foreground">This design wasn&apos;t made with the {tool.title}.</p>
                        <div className="flex gap-2">
                            <Button asChild variant="outline"><Link href={editorHref}>Open in editor</Link></Button>
                            <Button asChild><Link href={toolHref(tool.id)}>Start new</Link></Button>
                        </div>
                    </div>
                }
            />
        )
```

  - Replace the main return with:

```tsx
    return (
        <ToolShell
            title={tool.title}
            description={tool.description}
            backHref={toolHref(tool.id)}
            balance={shownBalance}
            data-testid="social-tool"
            headerActions={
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
            settings={
                <TemplateToolForm
                    tool={tool}
                    document={document}
                    actions={actions}
                    images={images}
                    loadProjectImage={project.loadVersionImage}
                    resolveImageSrc={resolveImageSrc}
                />
            }
            preview={
                <div className="absolute inset-0" data-testid="social-tool-preview">
                    <RedesignDocumentPreview
                        document={document}
                        resolveImageSrc={resolveImageSrc}
                        padding={32}
                        onRendererReady={setRenderer}
                        className="absolute inset-0"
                    />
                    {exporter.insufficientOpen && <InsufficientCreditsModal onClose={exporter.closeInsufficient} />}
                </div>
            }
            actions={
                <>
                    <ToolAction label="Download PNG" cost={0} balance={shownBalance}>
                        <Button
                            variant="outline"
                            disabled={!renderer || exporter.pending !== null}
                            onClick={() => renderer && void exporter.exportStandard(renderer, name)}
                            data-testid="social-tool-download"
                        >
                            {exporter.pending === 'export-standard' ? <Loader2 className="animate-spin" /> : <Download />}
                            Download PNG
                            <PriceTag cost={0} />
                        </Button>
                    </ToolAction>
                    <ToolAction label="HD export" cost={CANVAS_HD_EXPORT_COST_CREDITS} balance={shownBalance}>
                        <Button
                            disabled={!renderer || exporter.pending !== null}
                            onClick={() => renderer && void exporter.exportHd(renderer, name)}
                            data-testid="social-tool-hd"
                        >
                            {exporter.pending === 'export-hd' ? <Loader2 className="animate-spin" /> : <Sparkles />}
                            Export HD
                            <PriceTag cost={CANVAS_HD_EXPORT_COST_CREDITS} />
                        </Button>
                    </ToolAction>
                </>
            }
        />
    )
```

  The `InsufficientCreditsModal` is `fixed`-positioned, so rendering it inside the preview is fine.

- [ ] **Step 4: Verify.**

Run: `npx tsc --noEmit && npx eslint src/views/social-tool-page`
Expected: clean.

Run: `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/social-tools.spec.ts --workers=1`
Expected: 3 passed.

---

### Task 3: Social formats on `ToolShell`

**Files:**
- Create: `src/features/social-tools/model/use-social-formats.ts`
- Create: `src/features/social-tools/ui/social-formats-settings.tsx`, `src/features/social-tools/ui/social-formats-preview.tsx`
- Delete: `src/features/social-tools/ui/social-formats-tool.tsx`, `src/views/social-tool-page/ui/social-tool-frame.tsx`
- Modify: `src/features/social-tools/index.ts`, `src/views/social-tool-page/ui/social-formats-page.tsx`
- Test: `tests/e2e/specs/social-formats.spec.ts`

**Interfaces:**
- Consumes: `CreativeSeriesRequest`, `CreativeSeriesOutcome`, `CreativeSeriesCanvas`, `ToolProjectImage` (existing), and `ToolShell`/`ToolAction`/`PriceTag`.
- Produces:

```ts
export interface UseSocialFormatsOptions {
    images: ToolProjectImage[]
    generate: (request: CreativeSeriesRequest) => Promise<CreativeSeriesOutcome>
}
export interface SocialFormatsState {
    source: string | null
    presetIds: string[]
    templateId: string          // '' = photo only
    headline: string
    phase: { name: 'form' } | { name: 'generating' } | { name: 'results'; canvases: CreativeSeriesCanvas[] }
    error: string | null
    renderers: Record<string, CanvasRendererApi>
    canGenerate: boolean
    chooseSource(versionId: string): void
    togglePreset(id: string): void
    chooseTemplate(id: string): void
    changeHeadline(value: string): void
    rendererCallback(canvasId: string): (api: CanvasRendererApi | null) => void
    run(): Promise<void>
    reset(): void              // back to the form
}
export function useSocialFormats(options: UseSocialFormatsOptions): SocialFormatsState
export function SocialFormatsSettings(props: { state: SocialFormatsState; images: ToolProjectImage[]; costPerFormat: number }): JSX.Element
export function SocialFormatsPreview(props: {
    state: SocialFormatsState; projectId: string; exportPending: boolean
    resolveImageSrc: (element: CanvasImageElement) => string
    exportPng: (renderer: CanvasRendererApi, name: string) => void
}): JSX.Element
```

- [ ] **Step 1: Update the e2e (failing).** In `social-formats.spec.ts`:
  - In "generates one creative per format…", replace

```ts
        await expect(page.locator('[data-testid="social-formats-cost"]')).toContainText('12 credits')
```

  with

```ts
        const summary = page.locator('[data-testid="tool-actions"] [data-testid="price-summary"]')
        await expect(summary).toContainText('4 creatives · ⚡ 12')
```

  and after the two `uncheck()` calls add `await expect(summary).toContainText('2 creatives · ⚡ 6')`.

  - Add a test:

```ts
    test('too few credits shows the shortfall and a top-up link', async ({ page }) => {
        await page.route('**/api/credits/balance', (route) => route.fulfill({ json: { balance: 1 } }))
        await openFormats(page)
        const summary = page.locator('[data-testid="tool-actions"] [data-testid="price-summary"]')
        await expect(summary).toHaveAttribute('data-state', 'insufficient')
        await expect(summary).toContainText('need 11 more')
        await expect(summary.locator('[data-testid="price-top-up"]')).toHaveAttribute('href', '/wallet')
        // The server stays the gate: the button is still enabled.
        await expect(page.locator('[data-testid="social-formats-generate"]')).toBeEnabled()
    })
```

  - Add an empty-state check at the end of "the headline field appears only with a template":

```ts
        await expect(page.locator('[data-testid="social-formats-placeholder"]')).toHaveCount(4)
```

  Check the balance response shape first: `src/features/credit-balance/api/client/services/credit.service.ts` reads `response.data.balance`. If it reads a different shape, match it in the mock.

  Run: `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/social-formats.spec.ts --workers=1`
  Expected: FAIL (`price-summary` missing).

- [ ] **Step 2: Create `model/use-social-formats.ts`.** The state logic moves out of `social-formats-tool.tsx` unchanged:

```ts
'use client'

import { useCallback, useRef, useState } from 'react'
import { CANVAS_PRESETS } from '@/entities/canvas'
import type { CanvasRendererApi } from '@/features/canvas-editor'
import type { CreativeSeriesCanvas, CreativeSeriesOutcome, CreativeSeriesRequest } from './formats-contracts'
import type { ToolProjectImage } from '../ui/photo-controls'

const DEFAULT_PRESET_IDS = ['instagram-post', 'instagram-story', 'linkedin-post', 'x-post']

type Phase = { name: 'form' } | { name: 'generating' } | { name: 'results'; canvases: CreativeSeriesCanvas[] }

export interface UseSocialFormatsOptions {
    images: ToolProjectImage[]
    generate: (request: CreativeSeriesRequest) => Promise<CreativeSeriesOutcome>
}

/** Social formats form + run state (idempotent paid request, result renderers). */
export function useSocialFormats({ images, generate }: UseSocialFormatsOptions) {
    const [sourceVersionId, setSourceVersionId] = useState<string | null>(null)
    const [presetIds, setPresetIds] = useState<string[]>(DEFAULT_PRESET_IDS)
    const [templateId, setTemplateId] = useState('')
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
    const changeRequest =
        <T,>(set: (value: T) => void) =>
        (value: T) => {
            requestIdRef.current = null
            set(value)
        }

    const source = sourceVersionId ?? images.at(-1)?.versionId ?? null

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

    return {
        source,
        presetIds,
        templateId,
        headline,
        phase,
        error,
        renderers,
        canGenerate: source !== null && presetIds.length > 0 && phase.name !== 'generating',
        chooseSource: changeRequest(setSourceVersionId),
        togglePreset: changeRequest((id: string) =>
            setPresetIds((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]))
        ),
        chooseTemplate: changeRequest(setTemplateId),
        changeHeadline: changeRequest(setHeadline),
        rendererCallback,
        run,
        reset: () => setPhase({ name: 'form' }),
    }
}

export type SocialFormatsState = ReturnType<typeof useSocialFormats>
```

`features/social-tools` importing a type from `features/canvas-editor` already happens (Task 6 of the previous plan). It is a type-only import from that feature's public API.

- [ ] **Step 3: `ui/social-formats-settings.tsx`.** These are the fieldsets from the old component, now reading `state`:

```tsx
'use client'

import { AlertTriangle } from 'lucide-react'
import { CANVAS_PRESETS, getCanvasTemplates } from '@/entities/canvas'
import { cn } from '@/shared/lib/css/utils'
import type { SocialFormatsState } from '../model/use-social-formats'
import type { ToolProjectImage } from './photo-controls'

const controlClass =
    'w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'

interface SocialFormatsSettingsProps {
    state: SocialFormatsState
    images: ToolProjectImage[]
    costPerFormat: number
}

export function SocialFormatsSettings({ state, images, costPerFormat }: SocialFormatsSettingsProps) {
    const disabled = state.phase.name === 'generating'
    return (
        <div className="flex flex-col gap-6" data-testid="social-formats">
            {state.error ? (
                <div
                    role="alert"
                    data-testid="social-formats-error"
                    className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                >
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>{state.error}</span>
                </div>
            ) : null}

            <fieldset className="flex flex-col gap-2" disabled={disabled}>
                <legend className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Photo</legend>
                <div className="grid grid-cols-5 gap-1.5">
                    {images.map((image) => (
                        <button
                            key={image.versionId}
                            type="button"
                            aria-pressed={image.versionId === state.source}
                            aria-label="Use this photo"
                            onClick={() => state.chooseSource(image.versionId)}
                            className={cn(
                                'aspect-square overflow-hidden rounded-md border bg-muted',
                                image.versionId === state.source ? 'border-primary ring-2 ring-primary/40' : 'border-border'
                            )}
                        >
                            <img src={image.previewUrl} alt="" className="size-full object-cover" />
                        </button>
                    ))}
                </div>
            </fieldset>

            <fieldset className="flex flex-col gap-1.5" disabled={disabled}>
                <legend className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Formats</legend>
                {CANVAS_PRESETS.map((preset) => (
                    <label key={preset.id} className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={state.presetIds.includes(preset.id)}
                            onChange={() => state.togglePreset(preset.id)}
                            data-testid={`social-formats-format-${preset.id}`}
                            className="size-4 accent-primary"
                        />
                        <span className="flex-1">{preset.name}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                            {preset.width} × {preset.height}
                        </span>
                    </label>
                ))}
                <p className="text-xs text-muted-foreground">⚡ {costPerFormat} per format</p>
            </fieldset>

            <fieldset className="flex flex-col gap-3" disabled={disabled}>
                <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Design</span>
                    <select
                        value={state.templateId}
                        onChange={(event) => state.chooseTemplate(event.target.value)}
                        className={cn(controlClass, 'h-9 py-0')}
                        data-testid="social-formats-template"
                    >
                        <option value="">Photo only</option>
                        {getCanvasTemplates().map((template) => (
                            <option key={template.id} value={template.id}>
                                Template · {template.name}
                            </option>
                        ))}
                    </select>
                </label>
                {state.templateId ? (
                    <label className="flex flex-col gap-1">
                        <span className="text-sm font-medium">Headline</span>
                        <input
                            type="text"
                            value={state.headline}
                            maxLength={200}
                            onChange={(event) => state.changeHeadline(event.target.value)}
                            placeholder="Your headline here"
                            className={controlClass}
                            data-testid="social-formats-headline"
                        />
                    </label>
                ) : null}
            </fieldset>
        </div>
    )
}
```

- [ ] **Step 4: `ui/social-formats-preview.tsx`.** Empty state with one placeholder per selected format, the results grid after generating:

```tsx
'use client'

import Link from 'next/link'
import { Download, Loader2, SquarePen } from 'lucide-react'
import { CANVAS_PRESETS, type CanvasImageElement } from '@/entities/canvas'
import { artboardAspect, RedesignDocumentPreview, type CanvasRendererApi } from '@/features/canvas-editor'
import { Button } from '@/shared/ui/button'
import type { SocialFormatsState } from '../model/use-social-formats'

/** Height of the format placeholders in the empty state, px. */
const PLACEHOLDER_HEIGHT = 140

interface SocialFormatsPreviewProps {
    state: SocialFormatsState
    projectId: string
    exportPending: boolean
    resolveImageSrc: (element: CanvasImageElement) => string
    exportPng: (renderer: CanvasRendererApi, name: string) => void
}

export function SocialFormatsPreview({ state, projectId, exportPending, resolveImageSrc, exportPng }: SocialFormatsPreviewProps) {
    if (state.phase.name === 'results') {
        return (
            <div className="grid grid-cols-2 gap-3 p-4 lg:grid-cols-4">
                {state.phase.canvases.map((canvas) => (
                    <div
                        key={canvas.id}
                        className="flex flex-col overflow-hidden rounded-lg border border-border bg-background"
                        data-testid="social-formats-result"
                    >
                        {canvas.document ? (
                            <RedesignDocumentPreview
                                document={canvas.document}
                                resolveImageSrc={resolveImageSrc}
                                padding={4}
                                onRendererReady={state.rendererCallback(canvas.id)}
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
                                disabled={!state.renderers[canvas.id] || exportPending}
                                onClick={() => state.renderers[canvas.id] && exportPng(state.renderers[canvas.id], canvas.name)}
                            >
                                <Download />
                                PNG
                            </Button>
                        </span>
                    </div>
                ))}
            </div>
        )
    }

    const selected = CANVAS_PRESETS.filter((preset) => state.presetIds.includes(preset.id))
    return (
        <div className="flex h-full flex-col items-center justify-center gap-6 p-6 text-center">
            {state.phase.name === 'generating' ? (
                <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Creating" />
            ) : null}
            <div className="flex flex-wrap items-end justify-center gap-4">
                {selected.map((preset) => (
                    <div key={preset.id} className="flex flex-col items-center gap-1.5" data-testid="social-formats-placeholder">
                        <div
                            className="rounded-md border-2 border-dashed border-muted-foreground/30 bg-background/60"
                            style={{ height: PLACEHOLDER_HEIGHT, aspectRatio: `${preset.width} / ${preset.height}` }}
                        />
                        <span className="text-xs text-muted-foreground">{preset.name}</span>
                    </div>
                ))}
            </div>
            <p className="text-sm text-muted-foreground">
                {selected.length === 0 ? 'Pick at least one format.' : 'Your creatives will appear here.'}
            </p>
        </div>
    )
}
```

- [ ] **Step 5: Update `src/features/social-tools/index.ts`.** Replace `export { SocialFormatsTool } from './ui/social-formats-tool'` with:

```ts
export { SocialFormatsSettings } from './ui/social-formats-settings'
export { SocialFormatsPreview } from './ui/social-formats-preview'
export { useSocialFormats } from './model/use-social-formats'
export type { SocialFormatsState } from './model/use-social-formats'
```

Delete `src/features/social-tools/ui/social-formats-tool.tsx`.

- [ ] **Step 6: Page.** In `social-formats-page.tsx`:
  - Keep `generate`, `resolveImageSrc` and the `exporter`.
  - Change `useCreditBalance()` to destructure `{ balance, isLoaded, refreshBalance }`, and add `const shownBalance = isLoaded ? balance : null`.
  - Add `const formats = useSocialFormats({ images, generate })` after `generate`.
  - Replace the return with:

```tsx
    const count = formats.presetIds.length
    const cost = count * CANVAS_SERIES_COST_PER_FORMAT_CREDITS
    const generating = formats.phase.name === 'generating'

    return (
        <ToolShell
            title={tool.title}
            description={tool.description}
            backHref={toolHref('formats')}
            balance={shownBalance}
            data-testid="social-formats-page"
            settings={
                status === 'ready' ? (
                    <SocialFormatsSettings
                        state={formats}
                        images={images}
                        costPerFormat={CANVAS_SERIES_COST_PER_FORMAT_CREDITS}
                    />
                ) : (
                    <p role={status === 'error' ? 'alert' : 'status'} className="text-sm text-muted-foreground">
                        {status === 'error' ? error : 'Loading…'}
                    </p>
                )
            }
            preview={
                <>
                    <SocialFormatsPreview
                        state={formats}
                        projectId={projectId}
                        exportPending={exporter.pending !== null}
                        resolveImageSrc={resolveImageSrc}
                        exportPng={(renderer, name) => void exporter.exportStandard(renderer, name)}
                    />
                    {exporter.insufficientOpen && <InsufficientCreditsModal onClose={exporter.closeInsufficient} />}
                </>
            }
            actions={
                formats.phase.name === 'results' ? (
                    <Button variant="outline" onClick={formats.reset}>
                        Create another series
                    </Button>
                ) : (
                    <ToolAction label={`${count} creative${count === 1 ? '' : 's'}`} cost={cost} balance={shownBalance}>
                        <Button
                            disabled={!formats.canGenerate || status !== 'ready'}
                            onClick={() => void formats.run()}
                            data-testid="social-formats-generate"
                        >
                            {generating ? <Loader2 className="animate-spin" /> : null}
                            {generating ? 'Creating…' : `Create ${count} creative${count === 1 ? '' : 's'}`}
                            <PriceTag cost={cost} />
                        </Button>
                    </ToolAction>
                )
            }
        />
    )
```

  - Imports: `Loader2` from lucide-react, `Button` from `@/shared/ui/button`, `PriceTag, ToolAction, ToolShell` from `@/widgets/tool-shell`, and `SocialFormatsPreview, SocialFormatsSettings, useSocialFormats` from `@/features/social-tools`. Remove `SocialFormatsTool` and `SocialToolFrame`.
  - Delete `src/views/social-tool-page/ui/social-tool-frame.tsx`. It has no remaining users: check with `grep -rn SocialToolFrame src`.
  - The old e2e waited for `[data-testid="social-formats"]` to be visible; it still exists (the settings root). Keep it.

- [ ] **Step 7: Verify.**

Run: `npx tsc --noEmit && npx vitest run && npx eslint src/features/social-tools src/views/social-tool-page`
Expected: clean.

Run: `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/social-formats.spec.ts --workers=1`
Expected: 4 passed.

---

### Task 4: Collage on `ToolShell`

**Files:**
- Create: `src/features/collage/ui/collage-settings.tsx`, `src/features/collage/ui/collage-preview.tsx`
- Delete: `src/features/collage/ui/collage-controls.tsx`
- Modify: `src/features/collage/index.ts`, `src/views/collage-page/ui/collage-page.tsx`
- Move: `src/app/(app)/(contained)/collage/page.tsx` → `src/app/(app)/collage/page.tsx` (`git mv`)
- Test: `tests/e2e/specs/collage.spec.ts`

**Interfaces:**
- Consumes: `UseCollageResult` (unchanged), `ToolShell`, `ToolAction`, `PriceTag`.
- Produces: `CollageSettings(props: UseCollageResult)`, `CollagePreview(props: UseCollageResult)`. All existing collage test ids stay.

- [ ] **Step 1: Write the failing e2e.** Add to the `Collage` describe in `collage.spec.ts` (outside the layout-presets describe):

```ts
    test('shows the price of each mode: layouts are free, AI blend costs credits', async ({ page }) => {
        await page.route('**/api/credits/balance', (route) => route.fulfill({ json: { balance: 0 } }))
        await signIn(page)
        await page.goto('/collage')

        const summary = page.locator('[data-testid="tool-actions"] [data-testid="price-summary"]')
        await expect(page.locator('[data-testid="balance-chip"]')).toContainText('0')
        await expect(summary).toHaveAttribute('data-state', 'free')
        await expect(summary).toContainText('Download collage · Free')

        await page.locator('[data-testid="collage-preset-ai-blend"]').click()
        await expect(summary).toContainText('AI collage · ⚡ 15')
        await expect(summary).toHaveAttribute('data-state', 'insufficient')
    })
```

Run: `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/collage.spec.ts -g "price of each mode" --workers=1`
Expected: FAIL (no `tool-actions`).

- [ ] **Step 2: `ui/collage-settings.tsx`.** These are the layout picker, dropzone and AI prompt from `collage-controls.tsx`, with the JSX unchanged:

```tsx
'use client'

import { Upload } from 'lucide-react'
import { MAX_COLLAGE_IMAGES, MIN_COLLAGE_IMAGES } from '@/shared/config/edit-pricing.config'
import type { UseCollageResult } from '../model/use-collage'
import { CollagePresetPicker } from './collage-preset-picker'

/** Left column: layout, photos and (AI blend) the prompt. */
export function CollageSettings({
    presets,
    preset,
    selectPreset,
    dropzone,
    photos,
    prompt,
    setPrompt,
    isSubmitting,
    isExporting,
}: UseCollageResult) {
    const full = photos.length >= MAX_COLLAGE_IMAGES
    const isLayout = preset.kind === 'layout'

    return (
        <div className="flex flex-col gap-6">
            <section className="space-y-3" aria-labelledby="collage-layouts-title">
                <h2 id="collage-layouts-title" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    Layout
                </h2>
                <CollagePresetPicker
                    presets={presets}
                    activeId={preset.id}
                    onSelect={selectPreset}
                    disabled={isSubmitting || isExporting}
                />
            </section>

            <div
                {...dropzone.getRootProps()}
                data-testid="collage-dropzone"
                className={`rounded-lg border-2 border-dashed p-4 text-center transition-colors ${
                    full ? 'opacity-60' : 'cursor-pointer hover:bg-muted/50'
                } ${dropzone.isDragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/25'}`}
            >
                <input {...dropzone.getInputProps()} />
                <Upload className="mx-auto h-6 w-6 text-muted-foreground" />
                <p className="mt-2 text-sm font-medium">
                    {dropzone.isDragActive
                        ? 'Drop here...'
                        : full
                          ? `${MAX_COLLAGE_IMAGES} photos added`
                          : isLayout
                            ? `Add photos (up to ${MAX_COLLAGE_IMAGES})`
                            : `Add ${MIN_COLLAGE_IMAGES}–${MAX_COLLAGE_IMAGES} photos`}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">PNG, JPEG (max 5MB each)</p>
            </div>

            {isLayout ? null : (
                <div>
                    <label htmlFor="collage-prompt" className="text-sm font-semibold">
                        How should they combine?
                    </label>
                    <textarea
                        id="collage-prompt"
                        data-testid="collage-prompt"
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        rows={3}
                        maxLength={1000}
                        placeholder="e.g. Blend these into one cozy travel poster"
                        className="mt-2 w-full resize-none rounded-lg border border-muted-foreground/25 bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus:border-primary"
                    />
                </div>
            )}
        </div>
    )
}
```

  Before this step, check `CollagePresetPicker`'s current layout. It was in a right column of about 20rem; in a 24rem column it should fit as is. If its grid assumed a horizontal scroll row on small screens, keep that.

- [ ] **Step 3: `ui/collage-preview.tsx`.** The layout sheet, or the AI photos:

```tsx
'use client'

import { X } from 'lucide-react'
import { MAX_COLLAGE_IMAGES, MIN_COLLAGE_IMAGES } from '@/shared/config/edit-pricing.config'
import type { UseCollageResult } from '../model/use-collage'
import { CollageLayoutPreview } from './collage-layout-preview'

/** Right column: the layout sheet, or the photos the AI will blend. */
export function CollagePreview({
    preset,
    photos,
    slots,
    tray,
    emptySlotCount,
    openForSlot,
    removePhoto,
    unplaceSlot,
    placePhoto,
    isExporting,
}: UseCollageResult) {
    const full = photos.length >= MAX_COLLAGE_IMAGES

    if (preset.kind === 'layout') {
        return (
            <div className="p-4 md:p-6">
                <CollageLayoutPreview
                    preset={preset}
                    slots={slots}
                    tray={tray}
                    emptySlotCount={emptySlotCount}
                    canAddPhotos={!full && !isExporting}
                    onAddToSlot={openForSlot}
                    onUnplaceSlot={unplaceSlot}
                    onPlacePhoto={placePhoto}
                    onRemovePhoto={removePhoto}
                />
            </div>
        )
    }

    if (photos.length === 0) {
        return (
            <div className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">
                Add {MIN_COLLAGE_IMAGES}–{MAX_COLLAGE_IMAGES} photos to blend them into one image.
            </div>
        )
    }

    return (
        <div className="grid grid-cols-3 gap-3 p-4 sm:grid-cols-4 md:p-6" data-testid="collage-file-list">
            {photos.map((photo) => (
                <div
                    key={photo.id}
                    className="relative aspect-square overflow-hidden rounded-lg border border-muted-foreground/20 bg-muted"
                    data-testid="collage-file-item"
                >
                    <img src={photo.url} alt={photo.file.name} className="h-full w-full object-cover" />
                    <button
                        type="button"
                        onClick={() => removePhoto(photo.id)}
                        aria-label={`Remove ${photo.file.name}`}
                        className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                    >
                        <X className="h-3 w-3" />
                    </button>
                </div>
            ))}
        </div>
    )
}
```

- [ ] **Step 4: Barrel.** In `src/features/collage/index.ts`, replace the `CollageControls` export with:

```ts
export { CollageSettings } from './ui/collage-settings'
export { CollagePreview } from './ui/collage-preview'
```

Delete `src/features/collage/ui/collage-controls.tsx`.

- [ ] **Step 5: Page.** Replace `src/views/collage-page/ui/collage-page.tsx`:

```tsx
'use client'

import { Download, Loader2, Sparkles } from 'lucide-react'
import { CollagePreview, CollageSettings, useCollage } from '@/features/collage'
import { useCreditBalance } from '@/features/credit-balance'
import { COLLAGE_COST_CREDITS, MIN_COLLAGE_IMAGES } from '@/shared/config/edit-pricing.config'
import { Button } from '@/shared/ui/button'
import { PriceTag, ToolAction, ToolShell } from '@/widgets/tool-shell'

export const CollagePage = () => {
    const collage = useCollage()
    const { balance, isLoaded } = useCreditBalance()
    const shownBalance = isLoaded ? balance : null
    const isLayout = collage.preset.kind === 'layout'

    return (
        <ToolShell
            title="Collage"
            description="Pick a layout and add your photos, or let AI blend them into one image."
            balance={shownBalance}
            data-testid="collage-page"
            settings={<CollageSettings {...collage} />}
            preview={<CollagePreview {...collage} />}
            actions={
                isLayout ? (
                    <ToolAction
                        label="Download collage"
                        cost={0}
                        balance={shownBalance}
                        hint={
                            <span data-testid="collage-download-hint">
                                {collage.emptySlotCount > 0
                                    ? `Fill ${collage.emptySlotCount} more ${collage.emptySlotCount === 1 ? 'slot' : 'slots'} to download.`
                                    : 'JPEG, 2048 px on the long side.'}
                            </span>
                        }
                    >
                        <Button onClick={collage.download} disabled={!collage.canDownload} data-testid="collage-download">
                            {collage.isExporting ? <Loader2 className="animate-spin" /> : <Download />}
                            {collage.isExporting ? 'Preparing collage...' : 'Download collage'}
                            <PriceTag cost={0} />
                        </Button>
                    </ToolAction>
                ) : (
                    <ToolAction
                        label="AI collage"
                        cost={COLLAGE_COST_CREDITS}
                        balance={shownBalance}
                        hint={
                            collage.photos.length > 0 && collage.photos.length < MIN_COLLAGE_IMAGES
                                ? `Add at least ${MIN_COLLAGE_IMAGES} photos to continue.`
                                : undefined
                        }
                    >
                        <Button onClick={collage.submit} disabled={!collage.canSubmit} data-testid="collage-submit">
                            {collage.isSubmitting ? <Loader2 className="animate-spin" /> : <Sparkles />}
                            {collage.isSubmitting ? 'Creating collage...' : 'Create collage'}
                            <PriceTag cost={COLLAGE_COST_CREDITS} />
                        </Button>
                    </ToolAction>
                )
            }
        />
    )
}
```

  Check the existing collage e2e for exact text assertions on `collage-download-hint` (for example `'Free · JPEG…'`) and the submit button label. If a spec asserts the old wording, update the assertion to the new wording and ledger it as a ruling.

- [ ] **Step 6: Move the route.** `git mv "src/app/(app)/(contained)/collage/page.tsx" "src/app/(app)/collage/page.tsx"`. The file content is unchanged.

- [ ] **Step 7: Verify.**

Run: `npx tsc --noEmit && npx vitest run && npx eslint src/features/collage src/views/collage-page "src/app/(app)/collage"`
Expected: clean (only `<img>` warnings allowed).

Run: `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/collage.spec.ts --workers=2`
Expected: all pass.

---

### Task 5: Pricing on the tool start pages

**Files:**
- Modify: `src/features/social-tools/model/social-tools.ts` (+ `social-tools.test.ts`)
- Modify: `src/views/social-tool-start-page/ui/social-tool-start-page.tsx`
- Test: `tests/e2e/specs/sidebar-navigation.spec.ts`

**Interfaces:**
- Produces: `pricing: string` on `TemplateToolDefinition` and `FormatsToolDefinition`; `data-testid="social-tool-pricing"` on the start page.

- [ ] **Step 1: Write the failing unit test.** Append inside `describe('social tools')` in `social-tools.test.ts`:

```ts
    it('states its pricing from the config constants', () => {
        for (const tool of SOCIAL_TOOLS) {
            expect(tool.pricing, tool.id).toContain(
                String(isTemplateTool(tool) ? CANVAS_HD_EXPORT_COST_CREDITS : CANVAS_SERIES_COST_PER_FORMAT_CREDITS)
            )
        }
    })
```

  Add the import: `import { CANVAS_HD_EXPORT_COST_CREDITS, CANVAS_SERIES_COST_PER_FORMAT_CREDITS } from '@/shared/config/canvas-pricing.config'`.

Run: `npx vitest run src/features/social-tools/model/social-tools.test.ts`. Expected: FAIL (`pricing` undefined).

- [ ] **Step 2: Implement.** In `social-tools.ts`:
  - Import the two constants.
  - Add `/** Shown under the title: what using the tool costs. */ pricing: string` to both definition interfaces.
  - Add the values:
    - meme, thumbnail, banner: ``pricing: `Free to create · HD export ⚡ ${CANVAS_HD_EXPORT_COST_CREDITS}`,``
    - formats: ``pricing: `⚡ ${CANVAS_SERIES_COST_PER_FORMAT_CREDITS} per format`,``

Run the unit test. Expected: PASS.

- [ ] **Step 3: Start page.** In `social-tool-start-page.tsx`:
  - Import `useCreditBalance` and `BalanceChip` (from `@/widgets/tool-shell`).
  - Add `const { balance, isLoaded } = useCreditBalance()`.
  - Insert as the first child of `<main>`:

```tsx
            <div className="flex justify-end lg:col-span-2">
                <BalanceChip balance={isLoaded ? balance : null} />
            </div>
```

  - Under the description paragraph:

```tsx
                    <p className="text-sm font-medium" data-testid="social-tool-pricing">
                        {tool.pricing}
                    </p>
```

- [ ] **Step 4: E2E.** In `sidebar-navigation.spec.ts`, in "Social tools open their start screens…", add inside the loop after the visibility check:

```ts
            await expect(page.locator('[data-testid="social-tool-pricing"]')).toContainText('⚡')
```

Run: `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/sidebar-navigation.spec.ts --workers=1`
Expected: 5 passed.

---

### Task 6: Verification

- [ ] **Step 1:** Run `npx vitest run && npx tsc --noEmit`. Expected: pass.
- [ ] **Step 2:** Run `npx eslint src/widgets/tool-shell src/features/social-tools src/features/collage src/features/credit-balance src/views "src/app/(app)"`. Expected: 0 errors.
- [ ] **Step 3:** Run `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/social-tools.spec.ts tests/e2e/specs/social-formats.spec.ts tests/e2e/specs/collage.spec.ts tests/e2e/specs/sidebar-navigation.spec.ts tests/e2e/specs/canvas-workspace.spec.ts --workers=2`. Expected: all pass. Re-run a failure alone before calling it a regression; the dev server times out under load.
- [ ] **Step 4: Visual check** (throwaway Playwright screenshots in the scratchpad, signed in with the seeded user):
  - `/tools/meme/<id>`, `/tools/formats/<id>` and `/collage` at 1440×900: same header, balance chip, left settings, right preview, bottom bar with the price lines.
  - The same pages at 390×844: no horizontal page scroll (`document.documentElement.scrollWidth === 390`), and the action bar wraps.
- [ ] **Step 5:** Report to the user, with any rulings and flaky re-runs. Commit only if asked.
