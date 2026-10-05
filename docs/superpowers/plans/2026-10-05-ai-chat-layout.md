# AI Chat Layout Implementation Plan

**Purpose**: Step-by-step plan for making AI Chat open straight into a chat with past sessions on the right.
**Audience**: Developers and LLM agents executing the plan.
**Last Updated**: 2026-10-05

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- `/editor` is an empty chat: attach a photo, optionally type a request, send.
- `/editor/[id]/chat` shows photo | chat | sessions.
- Past sessions are always visible on the right, or in a sheet on narrow screens.

**Architecture:**
- New UI in `features/photo-editor`: `SessionsPanel`/`SessionsToggle`, `NewChatComposer`, `useInitialPrompt`.
- Pure helpers (`formatRelativeTime`, `readInitialPrompt`) are unit-tested.
- The first request travels from `/editor` to the chat page as `?prompt=`, is sent once when the editor is ready, and is then removed from the URL.
- The pages in `views/editor-page` compose the pieces; the project header loses its back link on the chat tab.

**Tech Stack:**
- Next.js 16 App Router, React, TypeScript, Tailwind
- react-dropzone, sonner, lucide-react
- vitest, Playwright

**Spec:** `docs/superpowers/specs/2026-10-05-ai-chat-layout-design.md`

## Global Constraints

- Code style: 4-space indent, single quotes, no semicolons, print width about 120. Never run bare `prettier --write`.
- No commits unless the user asks.
- No new npm dependencies. No API or pricing changes. Use `EDIT_COST_CREDITS` from `src/shared/config/edit-pricing.config.ts`.
- FSD: `features/photo-editor` must not import `widgets`. The price tag is injected by the page (`views`) as a prop.
- Keep `data-testid="editor-upload-dropzone"` and its file input on `/editor`.
- Upload limits: PNG or JPEG, 5 MB, one file. Resize with `resizeImageForUpload` before `createProject`, as `UploadDropzone` does.
- The dev server for e2e runs on `http://localhost:3000`. Start it with `npm run dev` if it is not up.

## Review Focus

- **Reloading `/editor/{id}/chat?prompt=…` before the URL is cleaned must not post the edit twice.** Covered: Task 5 e2e "posts the first request once" reloads and counts POSTs.
- **A whitespace-only request with a photo creates the session free (no edit request).** Covered: Task 1 `readInitialPrompt('   ')` gives null; Task 5 e2e "photo only".
- **Pressing Enter in the textarea sends, and does not open a file dialog or submit twice.** Covered: the dropzone uses `noKeyboard`; Task 5 e2e sends with Enter and counts one POST.
- **Deleting the open session from the panel leaves the user somewhere valid.** Covered: Task 2 navigates to `/editor` when `activeProjectId` is deleted; Task 5 e2e.
- **Narrow screens (390 px): no horizontal scroll, and the sessions are reachable.** Covered: Task 5 e2e with `sessions-toggle`.

---

## File Map

| Path | Task | Responsibility |
| --- | --- | --- |
| `src/features/photo-editor/model/format-relative-time.ts` (+ test) | 1 | "5m ago" labels |
| `src/features/photo-editor/model/initial-prompt.ts` (+ test) | 1 | `readInitialPrompt` |
| `src/features/photo-editor/model/use-projects.ts` | 2 | `hasError` flag |
| `src/features/photo-editor/ui/sessions-panel.tsx` | 2 | `SessionsPanel`, `SessionsToggle` |
| `src/features/photo-editor/ui/new-chat-composer.tsx` | 3 | Photo + request composer with page-wide drop |
| `src/features/photo-editor/model/use-initial-prompt.ts` | 3 | Send `?prompt=` once, then clean the URL |
| `src/features/photo-editor/index.ts` | 2, 3 | Exports |
| `src/views/editor-page/ui/editor-home-page.tsx` | 4 | New chat screen |
| `src/views/editor-page/ui/project-chat-page.tsx` | 4 | Three columns + initial prompt |
| `src/widgets/project-workspace/ui/project-workspace-layout.tsx` | 4 | No back link on the chat tab |
| `tests/e2e/support/editor.ts` | 5 | `startChat` helper |
| `tests/e2e/specs/{editor,editor-workspace,sidebar-navigation}.spec.ts` | 5 | E2E |

---

### Task 1: Pure helpers

**Files:**
- Create: `src/features/photo-editor/model/format-relative-time.ts` + `format-relative-time.test.ts`
- Create: `src/features/photo-editor/model/initial-prompt.ts` + `initial-prompt.test.ts`

**Interfaces:**
- Produces:
  - `formatRelativeTime(iso: string, now?: Date): string`
  - `readInitialPrompt(params: { get(name: string): string | null }): string | null`
  - `INITIAL_PROMPT_PARAM = 'prompt'`
  - `MAX_INITIAL_PROMPT_LENGTH = 2000`

- [ ] **Step 1: Write the failing tests.**

`format-relative-time.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { formatRelativeTime } from './format-relative-time'

const now = new Date('2026-10-05T12:00:00Z')
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString()

describe('formatRelativeTime', () => {
    it('uses short relative labels for recent times', () => {
        expect(formatRelativeTime(ago(20_000), now)).toBe('just now')
        expect(formatRelativeTime(ago(5 * 60_000), now)).toBe('5m ago')
        expect(formatRelativeTime(ago(3 * 3_600_000), now)).toBe('3h ago')
        expect(formatRelativeTime(ago(2 * 86_400_000), now)).toBe('2d ago')
    })

    it('shows the date after a week', () => {
        expect(formatRelativeTime('2026-09-28T09:00:00Z', now)).toBe('Sep 28')
    })

    it('treats future or invalid dates as now / empty', () => {
        expect(formatRelativeTime(new Date(now.getTime() + 60_000).toISOString(), now)).toBe('just now')
        expect(formatRelativeTime('not a date', now)).toBe('')
    })
})
```

`initial-prompt.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { MAX_INITIAL_PROMPT_LENGTH, readInitialPrompt } from './initial-prompt'

const params = (value: string | null) => ({ get: (name: string) => (name === 'prompt' ? value : null) })

describe('readInitialPrompt', () => {
    it('is null without the parameter or with only whitespace', () => {
        expect(readInitialPrompt(params(null))).toBeNull()
        expect(readInitialPrompt(params('   '))).toBeNull()
    })

    it('trims the request', () => {
        expect(readInitialPrompt(params('  make it moody  '))).toBe('make it moody')
    })

    it('caps very long requests', () => {
        expect(readInitialPrompt(params('a'.repeat(MAX_INITIAL_PROMPT_LENGTH + 50)))).toHaveLength(MAX_INITIAL_PROMPT_LENGTH)
    })
})
```

- [ ] **Step 2: Run them.** `npx vitest run src/features/photo-editor/model`. Expected: FAIL (modules missing).

- [ ] **Step 3: Implement.**

`format-relative-time.ts`:

```ts
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Compact age for lists: "just now", "5m ago", "3h ago", "2d ago", then "Sep 28". */
export function formatRelativeTime(iso: string, now: Date = new Date()): string {
    const time = new Date(iso).getTime()
    if (Number.isNaN(time)) return ''
    const elapsed = now.getTime() - time
    if (elapsed < MINUTE) return 'just now'
    if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)}m ago`
    if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)}h ago`
    if (elapsed < 7 * DAY) return `${Math.floor(elapsed / DAY)}d ago`
    return new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}
```

`initial-prompt.ts`:

```ts
/** Search param that carries the first request from a new chat to the session page. */
export const INITIAL_PROMPT_PARAM = 'prompt'
export const MAX_INITIAL_PROMPT_LENGTH = 2000

/** The first request to send, or null when there is none worth sending. */
export function readInitialPrompt(params: { get(name: string): string | null }): string | null {
    const value = params.get(INITIAL_PROMPT_PARAM)?.trim()
    return value ? value.slice(0, MAX_INITIAL_PROMPT_LENGTH) : null
}
```

Run `npx vitest run src/features/photo-editor/model`. Expected: PASS (6 tests).

---

### Task 2: Sessions panel

**Files:**
- Modify: `src/features/photo-editor/model/use-projects.ts`
- Create: `src/features/photo-editor/ui/sessions-panel.tsx`
- Modify: `src/features/photo-editor/index.ts`

**Interfaces:**
- Consumes: `formatRelativeTime` (Task 1).
- Produces:
  - `SessionsPanel({ activeProjectId?, className? })`
  - `SessionsToggle({ activeProjectId?, className? })`
  - `useProjects()` additionally returns `hasError: boolean` and `retry(): void`.

- [ ] **Step 1: `useProjects` error flag.** In `use-projects.ts`:
  - add `const [hasError, setHasError] = useState(false)`;
  - in `refresh`: `setHasError(false)` after a successful load, `setHasError(true)` in the `catch`. Nothing is set synchronously before the `await`: `refresh` runs from an effect, and the repo's `react-hooks` lint flags a synchronous setState there, as it already does in `use-credit-balance.ts`;
  - add `retry` (called from a click, so synchronous setState is fine):

```ts
    const retry = useCallback(() => {
        setIsLoading(true)
        setHasError(false)
        void refresh()
    }, [refresh])
```

  - return `{ projects, isLoading, hasError, refresh, retry, remove }`.
  - In the panel below, the Retry button calls `retry()` instead of `refresh()`.

- [ ] **Step 2: Create `sessions-panel.tsx`:**

```tsx
'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ImageIcon, PanelRight, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/shared/lib/css/utils'
import { Button } from '@/shared/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/shared/ui/sheet'
import { Skeleton } from '@/shared/ui/skeleton'
import { formatRelativeTime } from '../model/format-relative-time'
import { useProjects } from '../model/use-projects'

interface SessionsListProps {
    activeProjectId?: string
    /** Called after a row is opened (closes the mobile sheet). */
    onNavigate?: () => void
}

function SessionsList({ activeProjectId, onNavigate }: SessionsListProps) {
    const router = useRouter()
    const { projects, isLoading, hasError, retry, remove } = useProjects()
    const [confirmingId, setConfirmingId] = useState<string | null>(null)

    const handleDelete = async (id: string) => {
        setConfirmingId(null)
        await remove(id)
        if (id === activeProjectId) router.push('/editor')
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-3">
                <h2 className="text-sm font-semibold">Sessions</h2>
                <Button asChild size="sm" variant="outline">
                    <Link href="/editor" onClick={onNavigate} data-testid="sessions-new-chat">
                        <Plus />
                        New chat
                    </Link>
                </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-2">
                {isLoading ? (
                    <div className="flex flex-col gap-2 p-1" aria-label="Loading sessions">
                        {[0, 1, 2].map((key) => (
                            <Skeleton key={key} className="h-12 w-full" />
                        ))}
                    </div>
                ) : hasError ? (
                    <div className="flex flex-col items-start gap-2 p-2 text-sm text-muted-foreground">
                        Couldn&apos;t load sessions.
                        <Button size="xs" variant="outline" onClick={retry}>
                            Retry
                        </Button>
                    </div>
                ) : projects.length === 0 ? (
                    <p className="p-2 text-sm text-muted-foreground">No sessions yet</p>
                ) : (
                    <ul className="flex flex-col gap-0.5">
                        {projects.map((project) => {
                            const active = project.id === activeProjectId
                            return (
                                <li key={project.id} className="group relative" data-testid="session-row">
                                    <Link
                                        href={`/editor/${project.id}/chat`}
                                        onClick={onNavigate}
                                        aria-current={active ? 'page' : undefined}
                                        className={cn(
                                            'flex items-center gap-3 rounded-lg p-2 pr-9 transition-colors hover:bg-accent',
                                            active && 'bg-accent'
                                        )}
                                    >
                                        <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
                                            {project.thumbnailUrl ? (
                                                <img src={project.thumbnailUrl} alt="" className="size-full object-cover" />
                                            ) : (
                                                <ImageIcon className="size-4 text-muted-foreground" />
                                            )}
                                        </span>
                                        <span className="flex min-w-0 flex-col">
                                            <span className="truncate text-sm">{project.name}</span>
                                            <span className="text-xs text-muted-foreground">
                                                {formatRelativeTime(project.updatedAt)}
                                            </span>
                                        </span>
                                    </Link>
                                    {confirmingId === project.id ? (
                                        <span className="absolute inset-y-1 right-1 flex items-center gap-1 rounded-md bg-background/95 px-1 shadow-xs">
                                            <Button size="xs" variant="outline" onClick={() => setConfirmingId(null)}>
                                                No
                                            </Button>
                                            <Button
                                                size="xs"
                                                variant="destructive"
                                                onClick={() => void handleDelete(project.id)}
                                                data-testid="session-row-delete-confirm"
                                            >
                                                Yes
                                            </Button>
                                        </span>
                                    ) : (
                                        <Button
                                            size="icon-xs"
                                            variant="ghost"
                                            aria-label="Delete session"
                                            onClick={() => setConfirmingId(project.id)}
                                            className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-destructive focus-visible:opacity-100"
                                            data-testid="session-row-delete"
                                        >
                                            <Trash2 />
                                        </Button>
                                    )}
                                </li>
                            )
                        })}
                    </ul>
                )}
            </div>
        </div>
    )
}

/** Right-hand list of past sessions (≥ lg). */
export function SessionsPanel({ activeProjectId, className }: { activeProjectId?: string; className?: string }) {
    return (
        <aside
            className={cn('hidden w-72 shrink-0 flex-col border-l border-border bg-background lg:flex', className)}
            data-testid="sessions-panel"
        >
            <SessionsList activeProjectId={activeProjectId} />
        </aside>
    )
}

/** "Sessions" button that opens the same list in a sheet (< lg). */
export function SessionsToggle({ activeProjectId, className }: { activeProjectId?: string; className?: string }) {
    const [open, setOpen] = useState(false)
    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
                <Button variant="outline" size="sm" className={cn('lg:hidden', className)} data-testid="sessions-toggle">
                    <PanelRight />
                    Sessions
                </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-80 gap-0 p-0" data-testid="sessions-sheet">
                <SheetHeader className="sr-only">
                    <SheetTitle>Sessions</SheetTitle>
                </SheetHeader>
                <SessionsList activeProjectId={activeProjectId} onNavigate={() => setOpen(false)} />
            </SheetContent>
        </Sheet>
    )
}
```

- [ ] **Step 3: Export.** Add `export { SessionsPanel, SessionsToggle } from './ui/sessions-panel'` to `src/features/photo-editor/index.ts`.

- [ ] **Step 4: Verify.** Run `npx tsc --noEmit && npx eslint src/features/photo-editor`. Expected: no errors (`<img>` warnings allowed).

---

### Task 3: New chat composer and the first-request hand-off

**Files:**
- Create: `src/features/photo-editor/ui/new-chat-composer.tsx`
- Create: `src/features/photo-editor/model/use-initial-prompt.ts`
- Modify: `src/features/photo-editor/index.ts`

**Interfaces:**
- Consumes: `readInitialPrompt`, `INITIAL_PROMPT_PARAM` (Task 1), `createProject` (existing), `resizeImageForUpload` (existing).
- Produces:
  - `NewChatComposer(props: { onCreated(projectId: string, prompt: string): void; sendAdornment?: (hasPrompt: boolean) => ReactNode })`
  - `useInitialPrompt({ ready: boolean, send: (prompt: string) => void }): void`
  - `initialPromptHref(projectId: string, prompt: string): string`

- [ ] **Step 1: `new-chat-composer.tsx`:**

```tsx
'use client'

import { ImageIcon, Loader2, Paperclip, SendHorizontal, X } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useDropzone, type FileRejection } from 'react-dropzone'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/shared/api/client/api-error-message'
import { resizeImageForUpload } from '@/shared/lib/upload/resize-image'
import { Button } from '@/shared/ui/button'
import { createProject } from '../api/client/services/project.service'

const MAX_FILE_SIZE = 5 * 1024 * 1024
const EXAMPLES = ['Remove the person in the background', 'Make the sky more dramatic', 'Make this look like golden hour']

interface NewChatComposerProps {
    /** The session exists; `prompt` is the (trimmed, maybe empty) first request. */
    onCreated: (projectId: string, prompt: string) => void
    /** Price shown on the send button (injected by the page). */
    sendAdornment?: (hasPrompt: boolean) => ReactNode
}

/**
 * Empty chat: drop or attach a photo anywhere on this screen, optionally type a request, send.
 * Sending creates the session; the page takes it from there.
 */
export function NewChatComposer({ onCreated, sendAdornment }: NewChatComposerProps) {
    const [file, setFile] = useState<File | null>(null)
    const [prompt, setPrompt] = useState('')
    const [sending, setSending] = useState(false)
    const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
    useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview])

    const onDropRejected = (rejections: FileRejection[]) => {
        const error = rejections[0]?.errors?.[0]
        if (!error) return
        if (error.code === 'file-too-large') toast.error('File too large (max 5MB)')
        else if (error.code === 'file-invalid-type') toast.error('Unsupported format. Use PNG or JPEG')
        else toast.error(error.message)
    }

    const dropzone = useDropzone({
        onDrop: (accepted) => accepted[0] && setFile(accepted[0]),
        onDropRejected,
        accept: { 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'] },
        multiple: false,
        maxSize: MAX_FILE_SIZE,
        // The whole screen is a drop target; clicks and keys belong to the composer.
        noClick: true,
        noKeyboard: true,
        disabled: sending,
    })

    const trimmed = prompt.trim()

    const send = async () => {
        if (!file || sending) return
        setSending(true)
        try {
            const upload = await resizeImageForUpload(file)
            const { project } = await createProject(upload)
            onCreated(project.id, trimmed)
        } catch (error) {
            toast.error(apiErrorMessage(error) ?? 'Upload failed')
            setSending(false)
        }
    }

    return (
        <div
            {...dropzone.getRootProps()}
            data-testid="editor-upload-dropzone"
            className="relative flex min-h-0 min-w-0 flex-1 flex-col"
        >
            <input {...dropzone.getInputProps()} />
            {dropzone.isDragActive ? (
                <div className="pointer-events-none absolute inset-3 z-10 flex items-center justify-center rounded-2xl border-2 border-dashed border-primary bg-accent/80 text-sm font-medium">
                    Drop the photo to attach it
                </div>
            ) : null}

            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-y-auto p-6 text-center">
                <h1 className="text-3xl font-semibold text-balance">Edit photos by asking.</h1>
                <p className="max-w-md text-muted-foreground">
                    Attach a photo, describe the change, and AI edits it for you.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                    {EXAMPLES.map((example) => (
                        <button
                            key={example}
                            type="button"
                            onClick={() => setPrompt(example)}
                            className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
                            data-testid="new-chat-example"
                        >
                            {example}
                        </button>
                    ))}
                </div>
            </div>

            <div className="shrink-0 p-4">
                <div
                    className="mx-auto w-full max-w-3xl rounded-2xl border border-border bg-background p-3 shadow-sm"
                    data-testid="new-chat-composer"
                >
                    {file && preview ? (
                        <div
                            className="mb-2 inline-flex max-w-full items-center gap-2 rounded-lg border border-border p-1 pr-2"
                            data-testid="new-chat-photo"
                        >
                            <img src={preview} alt="" className="size-12 rounded-md object-cover" />
                            <span className="min-w-0 truncate text-xs">{file.name}</span>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label="Remove photo"
                                disabled={sending}
                                onClick={() => setFile(null)}
                            >
                                <X />
                            </Button>
                        </div>
                    ) : null}
                    <div className="flex items-end gap-2">
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Attach photo"
                            disabled={sending}
                            onClick={dropzone.open}
                            data-testid="new-chat-attach"
                        >
                            {file ? <ImageIcon /> : <Paperclip />}
                        </Button>
                        <textarea
                            rows={1}
                            value={prompt}
                            maxLength={2000}
                            disabled={sending}
                            onChange={(event) => setPrompt(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' && !event.shiftKey) {
                                    event.preventDefault()
                                    void send()
                                }
                            }}
                            placeholder={file ? 'Describe the change (optional)…' : 'Describe the change…'}
                            className="max-h-40 min-h-9 flex-1 resize-none bg-transparent px-1 py-2 text-sm outline-none placeholder:text-muted-foreground"
                            data-testid="new-chat-prompt"
                        />
                        <Button type="button" disabled={!file || sending} onClick={() => void send()} data-testid="new-chat-send">
                            {sending ? <Loader2 className="animate-spin" /> : <SendHorizontal />}
                            {trimmed ? 'Send' : 'Start'}
                            {sendAdornment?.(trimmed.length > 0)}
                        </Button>
                    </div>
                    {file ? null : (
                        <p className="mt-2 text-xs text-muted-foreground" data-testid="new-chat-hint">
                            Attach a photo to start · PNG, JPEG (max 5MB) · or drop it anywhere
                        </p>
                    )}
                </div>
            </div>
        </div>
    )
}
```

- [ ] **Step 2: `use-initial-prompt.ts`:**

```ts
'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { INITIAL_PROMPT_PARAM, readInitialPrompt } from './initial-prompt'

/** Session URL that sends `prompt` as the first request (no parameter for an empty one). */
export function initialPromptHref(projectId: string, prompt: string): string {
    const base = `/editor/${projectId}/chat`
    const value = prompt.trim()
    return value ? `${base}?${INITIAL_PROMPT_PARAM}=${encodeURIComponent(value)}` : base
}

/**
 * Sends `?prompt=` once the chat is ready, then drops it from the URL, so a reload or back
 * navigation never sends it again. Needs a Suspense boundary (useSearchParams).
 */
export function useInitialPrompt({ ready, send }: { ready: boolean; send: (prompt: string) => void }) {
    const searchParams = useSearchParams()
    const router = useRouter()
    const pathname = usePathname()
    const handledRef = useRef<string | null>(null)
    const raw = searchParams.get(INITIAL_PROMPT_PARAM)

    useEffect(() => {
        if (raw === null) return
        if (!ready || handledRef.current === raw) return
        handledRef.current = raw

        const prompt = readInitialPrompt(searchParams)
        // Clean the URL first: even if sending fails, a reload must not resend.
        const next = new URLSearchParams(searchParams.toString())
        next.delete(INITIAL_PROMPT_PARAM)
        const query = next.toString()
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
        if (prompt) send(prompt)
    }, [raw, ready, send, searchParams, router, pathname])
}
```

- [ ] **Step 3: Export.** Add to `src/features/photo-editor/index.ts`:

```ts
export { NewChatComposer } from './ui/new-chat-composer'
export { initialPromptHref, useInitialPrompt } from './model/use-initial-prompt'
```

- [ ] **Step 4: Verify.** Run `npx tsc --noEmit && npx eslint src/features/photo-editor && npx vitest run`. Expected: clean, all tests pass.

---

### Task 4: Pages

**Files:**
- Modify: `src/views/editor-page/ui/editor-home-page.tsx`
- Modify: `src/views/editor-page/ui/project-chat-page.tsx`
- Modify: `src/widgets/project-workspace/ui/project-workspace-layout.tsx`

**Interfaces:**
- Consumes: `NewChatComposer`, `SessionsPanel`, `SessionsToggle`, `useInitialPrompt`, `initialPromptHref` (Tasks 2–3); `PriceTag` (`@/widgets/tool-shell`); `EDIT_COST_CREDITS`.

- [ ] **Step 1: `/editor` page.** Replace `editor-home-page.tsx`:

```tsx
'use client'

import { useRouter } from 'next/navigation'
import { initialPromptHref, NewChatComposer, SessionsPanel, SessionsToggle } from '@/features/photo-editor'
import { EDIT_COST_CREDITS } from '@/shared/config/edit-pricing.config'
import { PriceTag } from '@/widgets/tool-shell'

/** AI Chat home: an empty chat (photo + request) with past sessions on the right. */
export const EditorHomePage = () => {
    const router = useRouter()

    return (
        <div className="flex h-svh min-h-0 overflow-hidden md:h-[calc(100svh-1rem)]" data-testid="new-chat">
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
                <SessionsToggle className="absolute top-3 right-3 z-10" />
                <NewChatComposer
                    onCreated={(projectId, prompt) => router.push(initialPromptHref(projectId, prompt))}
                    sendAdornment={(hasPrompt) => <PriceTag cost={hasPrompt ? EDIT_COST_CREDITS : 0} />}
                />
            </div>
            <SessionsPanel />
        </div>
    )
}
```

- [ ] **Step 2: Chat page.** In `project-chat-page.tsx`:
  - import `SessionsPanel`, `SessionsToggle` and `useInitialPrompt` from `@/features/photo-editor`, plus `Suspense` from react;
  - rename the current component body to `ProjectChatPageContent`, and export `ProjectChatPage` as a `Suspense` wrapper around it (`useSearchParams` needs it; the fallback is the same "Loading..." block);
  - after `const editor = useEditor(...)`:

```tsx
    useInitialPrompt({
        ready: !editor.isLoading && !editor.error && editor.activeVersion !== null,
        send: (prompt) => void editor.sendPrompt(prompt),
    })
```

  - wrap the existing row:

```tsx
    return (
        <div className="flex min-h-0 flex-1">
            {/* Phone: photo on top, conversation below. Desktop: side by side. Sessions on the right (lg+). */}
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col md:flex-row">
                <SessionsToggle activeProjectId={projectId} className="absolute top-2 right-2 z-10" />
                {/* existing <EditorWorkspace …/> and <EditorChat …/> unchanged */}
            </div>
            <SessionsPanel activeProjectId={projectId} />
        </div>
    )
```

  `send` is a new arrow on every render; the hook's ref guard stops a resend. Wrap it with `useCallback` on `editor.sendPrompt` if the linter asks.

- [ ] **Step 3: No back link on the chat tab.** In `project-workspace-layout.tsx` `WorkspaceFrame`:
  - Replace the `back` computation with:

```tsx
    // Canvas goes back to its designs; the chat tab shows the sessions on screen, so it needs no back link.
    const inCanvas = /\/canvas\/?$/.test(usePathname())
```

  - Render the back button and the divider only when `inCanvas`, with `href="/canvas"` and the label `"All designs"`. Keep `data-testid="workspace-back"`.

- [ ] **Step 4: Verify.** Run `npx tsc --noEmit && npx eslint src/views/editor-page src/widgets/project-workspace`. Expected: no errors.

---

### Task 5: E2E

**Files:**
- Create: `tests/e2e/support/editor.ts`
- Modify: `tests/e2e/specs/editor.spec.ts`, `tests/e2e/specs/editor-workspace.spec.ts`, `tests/e2e/specs/sidebar-navigation.spec.ts`

- [ ] **Step 1: Run the current editor specs** to see what breaks (RED for the layout change):
  `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/editor.spec.ts tests/e2e/specs/editor-workspace.spec.ts tests/e2e/specs/sidebar-navigation.spec.ts --workers=1`.
  Expected: the upload-based tests time out waiting for `/chat`, because attaching no longer navigates.

- [ ] **Step 2: The helper** `tests/e2e/support/editor.ts`:

```ts
import { expect, type Page } from '@playwright/test'
import path from 'node:path'

const fixture = path.resolve(process.cwd(), 'tests/e2e/fixtures/editor-upload.png')

export const projectIdFromUrl = (url: string) => new URL(url).pathname.split('/')[2]

/** New chat on /editor: attach the fixture, optionally type a request, send. Returns the project id. */
export async function startChat(page: Page, prompt?: string): Promise<string> {
    await page.goto('/editor')
    await page.locator('[data-testid="editor-upload-dropzone"] input[type="file"]').setInputFiles(fixture)
    await expect(page.locator('[data-testid="new-chat-photo"]')).toBeVisible()
    if (prompt) await page.locator('[data-testid="new-chat-prompt"]').fill(prompt)
    await page.locator('[data-testid="new-chat-send"]').click()
    await page.waitForURL(/\/editor\/[\w-]+\/chat/)
    return projectIdFromUrl(page.url())
}
```

- [ ] **Step 3: Migrate the existing specs.**
  - **`editor.spec.ts`:**
    - Every `goto('/editor')` + `setInputFiles` + `waitForURL(/chat/)` sequence becomes `const projectId = await startChat(page)`. Keep the existing `projectIdFromUrl` or import it from the helper.
    - In "upload opens the workspace and lists the session", replace the final `goto('/editor')` and `editor-session` check with `await expect(page.locator('[data-testid="session-row"] a[aria-current="page"]')).toBeVisible()`.
    - In "session can be deleted…", use the panel: open `/editor`, rows `session-row`, hover, click `session-row-delete`, then `session-row-delete-confirm`. Expect the toast "Session deleted" and the count to drop by one.
  - **`editor-workspace.spec.ts`:** `createProject(page)` becomes `startChat(page)`.
  - **`sidebar-navigation.spec.ts`:**
    - `uploadFrom(page, '/editor', 'chat')` becomes `startChat(page)`; the `/canvas` path keeps `UploadDropzone`.
    - In "AI Chat entry stays active…", replace the `workspace-back` href check with `await expect(page.locator('[data-testid="workspace-back"]')).toHaveCount(0)` and `await expect(page.locator('[data-testid="sessions-panel"]')).toBeVisible()`.

- [ ] **Step 4: New tests** (append to the `Chat photo editor` describe in `editor.spec.ts`):

```ts
    test('AI Chat opens as an empty chat with the sessions on the right', async ({ page }) => {
        await signIn(page)
        await page.goto('/editor')
        await expect(page.locator('[data-testid="new-chat-prompt"]')).toBeVisible()
        await expect(page.locator('[data-testid="new-chat-send"]')).toBeDisabled()
        await expect(page.locator('[data-testid="new-chat-hint"]')).toContainText('Attach a photo')
        await expect(page.locator('[data-testid="sessions-panel"]')).toBeVisible()
    })

    test('photo + request opens the session and posts the first request once', async ({ page }) => {
        await signIn(page)
        const posts: string[] = []
        await page.route('**/api/projects/*/edits', async (route) => {
            posts.push(route.request().postDataJSON().prompt)
            await route.fulfill({ status: 400, json: { error: 'Insufficient credits' } })
        })

        await page.goto('/editor')
        await page.locator('[data-testid="editor-upload-dropzone"] input[type="file"]').setInputFiles(fixture)
        await page.locator('[data-testid="new-chat-prompt"]').fill('make the sky moody')
        await expect(page.locator('[data-testid="new-chat-send"]')).toContainText('10')
        // Enter sends.
        await page.locator('[data-testid="new-chat-prompt"]').press('Enter')
        await page.waitForURL(/\/editor\/[\w-]+\/chat/)
        const projectId = projectIdFromUrl(page.url())

        await expect.poll(() => posts).toEqual(['make the sky moody'])
        await expect(page).not.toHaveURL(/prompt=/)
        await page.reload()
        await expect(page.locator('[data-testid="editor-workspace"]')).toBeVisible()
        expect(posts).toHaveLength(1)

        await page.unroute('**/api/projects/*/edits')
        await page.request.delete(`/api/projects/${projectId}`)
    })

    test('photo only starts a free session without an edit request', async ({ page }) => {
        await signIn(page)
        let edits = 0
        await page.route('**/api/projects/*/edits', (route) => {
            edits += 1
            return route.fulfill({ status: 400, json: { error: 'unexpected' } })
        })
        await page.goto('/editor')
        await page.locator('[data-testid="editor-upload-dropzone"] input[type="file"]').setInputFiles(fixture)
        await page.locator('[data-testid="new-chat-prompt"]').fill('   ')
        await expect(page.locator('[data-testid="new-chat-send"]')).toContainText('Free')
        await page.locator('[data-testid="new-chat-send"]').click()
        await page.waitForURL(/\/editor\/[\w-]+\/chat$/)
        const projectId = projectIdFromUrl(page.url())
        await expect(page.locator('[data-testid="editor-workspace"]')).toBeVisible()
        expect(edits).toBe(0)
        await page.unroute('**/api/projects/*/edits')
        await page.request.delete(`/api/projects/${projectId}`)
    })

    test('the sessions panel switches sessions and deleting the open one returns to a new chat', async ({ page }) => {
        await signIn(page)
        const first = await startChat(page)
        const second = await startChat(page)

        const active = page.locator('[data-testid="session-row"] a[aria-current="page"]')
        await expect(active).toHaveAttribute('href', `/editor/${second}/chat`)
        await page.locator(`[data-testid="session-row"] a[href="/editor/${first}/chat"]`).click()
        await page.waitForURL(`**/editor/${first}/chat`)
        await expect(active).toHaveAttribute('href', `/editor/${first}/chat`)

        const row = page.locator('[data-testid="session-row"]', { has: page.locator(`a[href="/editor/${first}/chat"]`) })
        await row.hover()
        await row.locator('[data-testid="session-row-delete"]').click()
        await row.locator('[data-testid="session-row-delete-confirm"]').click()
        await page.waitForURL(/\/editor$/)

        await page.request.delete(`/api/projects/${second}`)
    })

    test('on a phone the sessions open from a button', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 })
        await signIn(page)
        await page.goto('/editor')
        await expect(page.locator('[data-testid="sessions-panel"]')).toBeHidden()
        await page.locator('[data-testid="sessions-toggle"]').click()
        await expect(page.locator('[data-testid="sessions-sheet"]')).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    })
```

  The insufficient-credits mock in "photo + request" keeps the edit free and real (no model call): the chat shows the modal, which is fine for this test.

- [ ] **Step 5: Run.**

`npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/editor.spec.ts tests/e2e/specs/editor-workspace.spec.ts tests/e2e/specs/sidebar-navigation.spec.ts --workers=1`
Expected: all pass.

---

### Task 6: Verification

- [ ] **Step 1:** `npx vitest run && npx tsc --noEmit`. Expected: pass.
- [ ] **Step 2:** `npx eslint src/features/photo-editor src/views/editor-page src/widgets/project-workspace`. Expected: 0 errors.
- [ ] **Step 3:** `npx playwright test -c tests/e2e/playwright.config.ts --project=chromium tests/e2e/specs/editor.spec.ts tests/e2e/specs/editor-workspace.spec.ts tests/e2e/specs/sidebar-navigation.spec.ts tests/e2e/specs/social-tools.spec.ts tests/e2e/specs/canvas-workspace.spec.ts --workers=2`. Expected: all pass; re-run any failure alone before calling it a regression.
- [ ] **Step 4:** Screenshots at 1440×900 and 390×844 of `/editor` and `/editor/{id}/chat`: the chat is ready to type, the sessions are on the right (or behind the button), and nothing overflows.
- [ ] **Step 5:** Report to the user with rulings. Commit only if asked.
