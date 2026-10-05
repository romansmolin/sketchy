# 01 · Project Workspace Routing and Chat Integration

**Purpose**: Turn `/editor/[projectId]` into a project workspace with Chat and Canvas tabs that share the same project context.
**Audience**: Implementer of task 01.
**Last Updated**: 2026-09-29

## Context

The chat already belongs to a project: `EditorChat` renders the `edit_version` chain of one `edit_project`. The whole screen is a single page, `EditorWorkspacePage` (`src/views/editor-page/ui/editor-workspace-page.tsx`), and it owns `useEditor(projectId)` and `useCreditBalance()` directly.

To add a Canvas tab next to it, that page-level state has to move up into a layout that stays mounted across tab switches. This task is only about routing and state lifting. The canvas itself starts in task 03.

## Goal

- `/editor/[projectId]/chat` shows today's chat editor with identical behavior.
- `/editor/[projectId]/canvas` exists and shows a placeholder.
- `/editor/[projectId]` redirects to `/chat`.
- Project data, chat state (including an in-flight edit) and credit balance stay alive when the user switches tabs.

## Scope

- New nested layout `src/app/(editor)/editor/[projectId]/layout.tsx`. It stays thin: it awaits `params` and renders a workspace layout view with `projectId`.
- `src/app/(editor)/editor/[projectId]/page.tsx` becomes a server `redirect(\`/editor/${projectId}/chat\`)`.
- New route pages `.../[projectId]/chat/page.tsx` and `.../[projectId]/canvas/page.tsx`. Each renders a view module.
- New widget `src/widgets/project-workspace/`:
  - `model/project-workspace-context.tsx`: `ProjectWorkspaceProvider` + `useProjectWorkspace()`. It wraps the existing `useEditor(projectId, { onAfterEdit: refreshBalance })` and `useCreditBalance()` and exposes them together with `projectId`.
  - `ui/project-workspace-layout.tsx`: `EditorSidebar` + tab bar (Chat | Canvas) + `{children}`. It handles the loading and error states currently in `EditorWorkspacePage`.
  - `ui/workspace-tabs.tsx`: `next/link` tabs, active tab from `usePathname()`, `data-testid="workspace-tab-chat" | "workspace-tab-canvas"`.
  - `index.ts` public API.
- `src/views/editor-page/`: split `EditorWorkspacePage` into `ProjectChatPage` (renders `EditorWorkspace` + `EditorChat` from context) and `ProjectCanvasPage` (placeholder for now). Export both from `index.ts`.
- Update internal links to point at the explicit tab:
  - `editor-sidebar.tsx` session links → `/editor/{id}/chat`
  - `use-collage.ts:97` and `editor-home-page.tsx:24` → `/editor/{id}/chat`
- Update e2e specs that match `/\/editor\/[\w-]+/` and `split('/editor/')[1]`: `editor.spec.ts`, `collage.spec.ts`.

## Out of Scope

- Any Konva or canvas rendering.
- Changing chat behavior, the prompt flow, credits or the `edit_version` model.
- Renaming `/editor` to `/project`, or moving `photo-editor` files.
- Changing the `(app)` sidebar (`variant-01.tsx` keeps linking to `/editor`).

## Implementation Notes

- Existing pieces to reuse without rewriting: `useEditor` (`src/features/photo-editor/model/use-editor.ts`), `EditorChat`, `EditorWorkspace`, `EditorSidebar`, `useCreditBalance` (`src/features/credit-balance`).
- Lift `useEditor` into the provider unchanged. Its `sendPrompt` promise then survives a tab switch, because a Next.js App Router layout is not remounted when navigating between its child segments.
- FSD: widget → features is allowed. Views consume the widget's `useProjectWorkspace()` through `@/widgets/project-workspace`. Check with `npm run verify:api`.
- The `EditorWorkspace` + `EditorChat` split stays. Only its data source changes from local hooks to context.
- Redirect: use `redirect()` from `next/navigation` inside the async server page. It's a 307, and old bookmarks and shared links keep working.
- Keep the root `/editor` (upload home) as is.

## Acceptance Criteria

- [ ] Visiting `/editor/{id}` lands on `/editor/{id}/chat`.
- [ ] Chat tab behavior matches today: send prompt, insufficient-credits modal, retry, undo/redo, download, compare.
- [ ] Switching to Canvas and back while an edit is processing keeps the pending bubble, and the result appears when it finishes.
- [ ] Credit balance in the sidebar updates after an edit, on either tab.
- [ ] Deleting the active session from the sidebar still routes to `/editor`.
- [ ] Unknown or foreign project IDs still show "Project not found" (404 semantics preserved).
- [ ] Existing e2e specs `editor.spec.ts` and `collage.spec.ts` pass after URL updates. New spec: tab switch keeps project context (happy path), and `/editor/{id}` redirects (edge case).
- [ ] `npm run lint`, `npm run build`, `npm run verify:api` pass.

## Dependencies

None.

## Risks / Edge Cases

- Keep the `(editor)` layout's `<html>/<body>`. The new nested layout must not render `<html>` again.
- `usePathname()` active-tab detection should cope with trailing slashes.
- The error state for a foreign project must not flash the tab bar for a project the user doesn't own.
- `sign-out.spec.ts` navigates to `/editor`. Make sure it's unaffected.
