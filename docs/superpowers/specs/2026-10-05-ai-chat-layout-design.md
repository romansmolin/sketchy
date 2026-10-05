# AI Chat Layout — Design

**Purpose**: Specify how AI Chat opens straight into a chat screen with past sessions in a right-hand panel, and how a new chat starts from a photo plus a request.
**Audience**: Developers and LLM agents implementing or reviewing the change.
**Last Updated**: 2026-10-05

## Context

Today AI Chat has two different screens:

- `/editor` is a landing page: a heading, an upload dropzone, and a grid of all sessions below (`EditorHomePage`).
- `/editor/[id]/chat` is the project chat: the photo viewer (`EditorWorkspace`) on the left and the conversation (`EditorChat`) on the right. Other sessions are not visible; a header link ("All sessions") goes back to the landing page.

Users expect a chat app: open AI Chat and type immediately, with past sessions always visible on the right.

## Decisions Already Made

| # | Decision |
| --- | --- |
| New chat | `/editor` is an empty chat. Its composer has "Attach photo", and photos can also be dropped anywhere on the screen. Sending a photo with text creates the session and immediately runs that text as the first edit. Sending a photo alone creates the session for free. |
| Session view | `/editor/[id]/chat` has three columns: photo and versions, chat, sessions. |
| Sessions panel | The panel is on the right. Below the `lg` breakpoint it becomes a sheet opened by a "Sessions" button. |
| Scope | Layout and the new-chat flow only. No API, pricing or edit-logic changes. The Canvas tab is unchanged. |

## Architecture

### Sessions panel — `src/features/photo-editor/ui/sessions-panel.tsx`

```tsx
interface SessionsPanelProps {
    /** Highlighted session (the open one), if any. */
    activeProjectId?: string
    className?: string
}
```

- **Data:** `useProjects()` (`projects`, `isLoading`, `remove`), the same hook `ProjectSessionList` uses.
- **Header:** "Sessions" and a "New chat" button that links to `/editor` (`data-testid="sessions-new-chat"`).
- **Rows (`data-testid="session-row"`, `aria-current="page"` when active):**
  - 40 px thumbnail (`thumbnailUrl`, or an image icon when there is none), the name truncated, and `formatRelativeTime(updatedAt)`.
  - The whole row links to `/editor/{id}/chat`.
  - Delete is an icon button visible on hover/focus, with a Yes/No confirmation inline. It reuses the `ProjectSessionList` pattern, with test ids `session-row-delete` and `session-row-delete-confirm`.
  - Deleting the active session navigates to `/editor`.
- **States:**
  - loading: three skeleton rows;
  - empty: "No sessions yet".
- **Layout:**
  - `≥ lg`: a `w-72 shrink-0 border-l` column with its own scroll (`data-testid="sessions-panel"`).
  - `< lg`: hidden. `SessionsToggle` (exported from the same file) renders a "Sessions" button that opens the panel content in the shared `Sheet` (`side="right"`).

### Relative time — `src/features/photo-editor/model/format-relative-time.ts`

```ts
/** "just now", "5m ago", "3h ago", "2d ago", then the date as "Sep 28". `now` injectable for tests. */
export function formatRelativeTime(iso: string, now?: Date): string
```

### Composer for a new chat — `src/features/photo-editor/ui/new-chat-composer.tsx`

- Shown at the bottom of the empty chat on `/editor`.
- **Attaching a photo:**
  - via a paperclip button (`data-testid="new-chat-attach"`), or by dropping a file anywhere on the page;
  - the drop area is a `react-dropzone` root on the whole new-chat screen, `noClick`, keeping `data-testid="editor-upload-dropzone"` and its file input so existing tests can still set files;
  - limits are the same as `UploadDropzone`: PNG/JPEG, 5 MB, one file;
  - photos are resized client-side the same way as `UploadDropzone`, before upload.
- **Attached photo:** a thumbnail chip with a remove button (`data-testid="new-chat-photo"`).
- **Text:** a textarea for the request (`data-testid="new-chat-prompt"`). Enter sends, Shift+Enter adds a new line.
- **Send button (`data-testid="new-chat-send"`):**
  - disabled without a photo, with the hint "Attach a photo to start";
  - shows `PriceTag` from `@/widgets/tool-shell`: `⚡ EDIT_COST_CREDITS` when there is text, `Free` when the photo is sent alone.
- **On send:**
  1. `createProject(file)` (existing service).
  2. `router.push('/editor/{id}/chat' + (text ? '?prompt=' + encodeURIComponent(text) : ''))`.
  3. On error, a toast, and the composer keeps the photo and text.
- **Example prompts:** chips above the composer fill the textarea; they do not send.

`features/photo-editor` must not import `widgets`. The composer therefore takes a `sendAdornment?: ReactNode` prop, and the page (`views`) passes `<PriceTag cost={…} />`.

### First-prompt hand-off — `src/features/photo-editor/model/use-initial-prompt.ts`

```ts
/** Sends `?prompt=` once when the chat is ready, then removes it from the URL (no resend on reload). */
export function useInitialPrompt(options: { ready: boolean; send: (prompt: string) => void }): void
```

This mirrors `useAddImageFromSearchParams` in `project-canvas-page.tsx`:

- a ref remembers the handled value;
- `router.replace` removes the parameter with `scroll: false`;
- an empty or whitespace-only value is removed without sending.

The pure part is `readInitialPrompt(searchParams): string | null` (trimmed, at most 2000 characters), and it is unit-tested.

## Pages

### `/editor` — `src/views/editor-page/ui/editor-home-page.tsx`

The page fills the height like the editor workspace (`flex h-svh … md:h-[calc(100svh-1rem)]`). It moves out of the `(contained)` layout if it is in one; it is not, since `src/app/(app)/editor/page.tsx` is already full-bleed.

```text
┌────────────────────────────────────────────┬──────────────┐
│  (centered) Edit photos by asking           │ Sessions [+] │
│  Upload a photo and describe the change.    │ ▣ …          │
│  [example chip] [example chip] [chip]       │              │
│                                             │              │
│  ┌─ composer ──────────────────────────┐    │              │
│  │ 📎 [photo]  Describe the change…  ➤ │    │              │
│  └─────────────────────────────────────┘    │              │
└────────────────────────────────────────────┴──────────────┘
```

Below `lg`, the panel is replaced by a `SessionsToggle` in the top-right corner. The old session grid on this page is removed; `ProjectSessionList` stays in use by `/canvas` and the tool start pages.

### `/editor/[id]/chat` — `src/views/editor-page/ui/project-chat-page.tsx`

- Row layout: `EditorWorkspace` | `EditorChat` | `SessionsPanel activeProjectId={projectId}` (panel `≥ lg` only).
- On `< lg`, a `SessionsToggle` is shown in the chat page's top area.
- `useInitialPrompt({ ready: !editor.isLoading && !editor.error, send: editor.sendPrompt })`.
- The project header (`ProjectWorkspaceLayout`) keeps the AI Chat / Canvas tabs. On the chat tab, the back link ("All sessions" → `/editor`) is removed, because the sessions are on screen. The Canvas tab keeps "All designs" → `/canvas`.

## Error Handling

- **Upload fails** (size, type, server): a toast. The composer keeps its state and no navigation happens.
- **The first edit fails** (for example insufficient credits): the existing `useEditor` handling applies (the insufficient-credits modal in `EditorChat`). The session already exists and shows the photo.
- **Sessions list fails to load:** the panel shows "Couldn't load sessions" with a Retry button (`refresh`).

## Testing

### Unit (vitest)

- `format-relative-time.test.ts`: just now / minutes / hours / days / older-date cases with a fixed `now`.
- `use-initial-prompt.test.ts` (pure `readInitialPrompt`): a missing parameter gives null; whitespace gives null; the value is trimmed; over 2000 characters it is truncated.

### E2E (Playwright)

- `editor.spec.ts` (updated):
  - **New chat:** `/editor` shows `new-chat-prompt`, `new-chat-send` (disabled) and `sessions-panel`.
  - **Photo + text:** attaching the fixture and typing then sending opens `/editor/{id}/chat`. The edits endpoint (`POST /api/projects/{id}/edits`) is mocked and receives the prompt exactly once. The URL no longer contains `prompt=`. Reloading does not post again.
  - **Photo only:** opens the chat with no edit request.
  - **Sessions panel:** the new session appears in the panel; clicking another row opens it, with `aria-current="page"` on the active row.
  - **Narrow screen (390 px):** the panel is hidden; "Sessions" opens a sheet listing the sessions.
- `editor-workspace.spec.ts` and `sidebar-navigation.spec.ts`: helpers that uploaded through the old dropzone now attach the photo and click send.

## Out of Scope

- Renaming sessions, or better session names than the uploaded file name.
- Search or grouping in the sessions panel.
- Streaming responses or changes to `EditorChat` messages.
