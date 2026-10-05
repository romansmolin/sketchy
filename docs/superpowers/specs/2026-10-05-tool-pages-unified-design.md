# Unified Tool Pages and Clear Pricing — Design

**Purpose**: Specify one shared page frame for the five creation tools (Meme generator, Thumbnail maker, Banner maker, Social formats, Collage), and one consistent way to show what each action costs.
**Audience**: Developers and LLM agents implementing or reviewing the change.
**Last Updated**: 2026-10-05

## Context

Users can't tell how much a generation costs. Each tool shows pricing in its own way, and none shows the balance next to the action:

| Tool | Today |
| --- | --- |
| Meme / Thumbnail / Banner | Download PNG has no price label. HD shows `HD · 5 credits`. No balance. |
| Social formats | Text: `Uses 12 credits (3 per format). You have N.` |
| Collage | Layout mode: a "Free" hint under the button. AI mode: `Create Collage · 15 credits` on the button. No balance. |

The five pages also use three different layouts:

- `SocialToolFrame` (the template tools);
- a full-width form (Social formats);
- a centered container with layouts on the right (Collage).

## Decisions Already Made

| # | Decision |
| --- | --- |
| Frame | All five tools use one frame. A header holds back, title, description and the balance. The body has settings on the left and the preview or result on the right. A sticky action bar sits at the bottom. |
| Pricing | Every action shows its price. Free actions say "Free". Paid actions show one summary line: cost, current balance, balance after. Not enough credits turns the line red and shows "Top up →" (`/wallet`). The balance is always visible in the header. |
| Scope | Layout and presentation only. No change to prices, APIs, billing or tool logic. Transform Images and the editor are out of scope. |

## Architecture

### `src/widgets/tool-shell/`

This is a widget because it composes `features/credit-balance`; `shared/ui` must not import features.

| File | Export | Responsibility |
| --- | --- | --- |
| `model/price.ts` | `describePrice(cost, balance)` | Pure pricing logic (unit-tested) |
| `ui/tool-shell.tsx` | `ToolShell` | Page frame |
| `ui/balance-chip.tsx` | `BalanceChip` | Header balance with a link to `/wallet` |
| `ui/price-summary.tsx` | `PriceSummary` | The cost line for one action |
| `ui/price-tag.tsx` | `PriceTag` | "Free" or "⚡ N" chip used inside buttons |
| `index.ts` | public API | |

```ts
export type PriceState =
    | { kind: 'free' }
    | { kind: 'loading'; cost: number }                       // balance not known yet
    | { kind: 'affordable'; cost: number; balance: number; after: number }
    | { kind: 'insufficient'; cost: number; balance: number; missing: number }

/** `balance` null = not loaded yet. Cost 0 is free. */
export function describePrice(cost: number, balance: number | null): PriceState
```

```tsx
interface ToolShellProps {
    title: string
    description?: string
    backHref?: string
    /** Extra header controls (undo/redo, open in editor). The balance chip is always shown. */
    headerActions?: ReactNode
    /** Left column (settings). */
    settings: ReactNode
    /** Right column (preview / result). */
    preview: ReactNode
    /** Sticky bottom bar: price summaries and action buttons. */
    actions?: ReactNode
    balance: number | null
    'data-testid'?: string
}
```

- **Layout:**
  - Root: `flex h-svh md:h-[calc(100svh-1rem)] flex-col overflow-hidden`, the same height as the editor workspace.
  - Body: `flex-col md:flex-row`. Settings: `md:w-96 shrink-0 overflow-y-auto border-r p-4`. Preview: `flex-1 min-w-0 bg-muted relative`.
  - Action bar: `border-t px-4 py-3`, a row that wraps on narrow screens.
- **Balance chip:** `⚡ 49 785` in the header. It links to `/wallet` and has the title "Your credits — top up". While loading it shows `⚡ …`.
- **`PriceSummary({ label, cost, balance })` renders `describePrice`:**
  - free: `<label> · Free`
  - loading: `<label> · ⚡ N`
  - affordable: `<label> · ⚡ N · you have B · after A`
  - insufficient: in red, `<label> · ⚡ N · you have B — need M more · Top up →`
  - Numbers use `toLocaleString('en-US')`.
  - `data-testid="price-summary"`, with `data-state` set to the state kind.
- **`PriceTag({ cost })`:** "Free" for 0, otherwise `⚡ N`. Buttons keep working when credits are short; the server is still the gate and the existing insufficient-credits modal still opens.

### Balance loading state

`useCreditBalance()` (`src/features/credit-balance/model/use-credit-balance.ts`) gains `isLoaded: boolean`, which becomes true after the first successful load. Today `balance` starts at `0`, so every price would briefly show as "insufficient". Pages pass `isLoaded ? balance : null` to the shell. Existing callers are unaffected.

## Pages

### Meme / Thumbnail / Banner (`src/views/social-tool-page/ui/template-tool-page.tsx`)

- Replace `SocialToolFrame` with `ToolShell`:
  - `settings` = `TemplateToolForm`;
  - `preview` = the existing `RedesignDocumentPreview`;
  - `headerActions` = save status, Undo/Redo, "Open in editor".
- Action bar:
  - `PriceSummary label="Download PNG" cost={0}` with the "Download PNG" button (`PriceTag` Free);
  - `PriceSummary label="HD export" cost={CANVAS_HD_EXPORT_COST_CREDITS}` with the "Export HD" button (`PriceTag ⚡ 5`).
- The guard ("not made with this tool") renders inside `ToolShell`. Its preview area holds the message and `settings` is empty.
- `SocialToolFrame` is deleted once the formats page also moves.

### Social formats (`src/views/social-tool-page/ui/social-formats-page.tsx` + `features/social-tools/ui/social-formats-tool.tsx`)

- `SocialFormatsTool` is split into:
  - `SocialFormatsSettings`: photo, formats, design, headline;
  - `SocialFormatsPreview`: before generating, an empty state "Your creatives will appear here" with one outlined box per selected format at its aspect ratio and labelled with the format name; after generating, the existing results grid with Open in editor and PNG.
  - The shared state (selection, phase, requestId, renderers) moves into a hook, `useSocialFormats`, in `features/social-tools/model/`.
- Action bar: `PriceSummary label={\`${n} creatives\`} cost={n × CANVAS_SERIES_COST_PER_FORMAT_CREDITS}` with the "Create" button (`PriceTag`). After generating, the bar shows "Create another series".
- The cost text now reads `⚡ 12` (`3 per format` stays as a hint under the formats list).

### Collage (`src/views/collage-page/ui/collage-page.tsx` + `features/collage/ui/collage-controls.tsx`)

- The page renders `ToolShell` (title "Collage", the current description, no back link). The route moves out of the `(contained)` group to full-bleed, so the shell gets the full height: `src/app/(app)/collage/page.tsx`.
- `CollageControls` splits into `CollageSettings` (layout picker, dropzone, AI prompt, the AI photo list) and `CollagePreview` (the layout preview in layout mode; the AI photos grid, or an empty state "Add 2–6 photos", in AI mode). `useCollage` is unchanged.
- **Action bar:**
  - Layout mode: `PriceSummary label="Download collage" cost={0}` with the "Download collage" button. Today's hint ("Fill N more slots…") stays as helper text.
  - AI mode: `PriceSummary label="AI collage" cost={COLLAGE_COST_CREDITS}` with "Create collage". The "add at least 2 photos" hint stays.
- Existing `data-testid`s (`collage-dropzone`, `collage-download`, `collage-download-hint`, `collage-prompt`, `collage-submit`, `collage-file-list`, `collage-file-item`, `collage-preset-*`) are kept.

### Tool start pages (`/tools/[tool]`)

- Add the `BalanceChip` at the top right of the start page.
- Add a `pricing` line under the description, from the tool definitions. `SocialToolDefinition` gains `pricing: string`:
  - Meme, Thumbnail, Banner: "Free to create · HD export ⚡ 5";
  - Social formats: "⚡ 3 per format".
- The prices come from `canvas-pricing.config.ts` constants interpolated in `social-tools.ts`, never hard-coded.

## Error Handling

- The balance failing to load leaves `isLoaded` false. Prices show the cost without "you have" and buttons stay enabled; the server still gates.
- Insufficient credits at click time keeps today's behavior: the existing modal (HD, Social formats) or the collage page's current error toast.

## Testing

### Unit (vitest)

`src/widgets/tool-shell/model/price.test.ts`:
- `describePrice(0, …)` is free;
- `describePrice(5, null)` is loading;
- `describePrice(12, 100)` is affordable with `after` 88;
- `describePrice(12, 4)` is insufficient with `missing` 8;
- a balance exactly equal to the cost is affordable with `after` 0.

### E2E (Playwright)

- `social-tools.spec.ts`: on the meme page, `price-summary` shows Free for Download PNG and `⚡ 5` for HD export; the balance chip is visible.
- `social-formats.spec.ts`: unticking formats updates the summary (`⚡ 6` for 2 formats); with the balance route mocked to 1 credit, the summary has `data-state="insufficient"` and a Top up link to `/wallet`. The existing cost assertion moves from `social-formats-cost` to `price-summary`.
- `collage.spec.ts`: layout mode shows a "Free" summary; the AI preset shows `⚡ 15`. Existing tests keep passing with unchanged testids.
- `sidebar-navigation.spec.ts`: the start page shows the pricing line.

## Out of Scope

- Changing prices or adding confirmation dialogs before charging.
- Transform Images, the AI chat editor, and the canvas editor's toolbar (it already has cost chips).
- Showing per-action history or receipts.
