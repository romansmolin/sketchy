# 10 · Chat → Canvas Command Boundary

**Purpose**: Define where project/canvas commands live and how chat will send them to the canvas, without coupling chat UI to Konva.
**Audience**: Implementer of task 10 and future AI-to-canvas work.
**Last Updated**: 2026-09-29

## Context

Today the chat (`EditorChat` + `useEditor.sendPrompt`) only produces new `edit_version` images through `POST /api/projects/[id]/edits` → `ApplyEditUseCase` → Gemini.

Future flow:

```text
User → Chat → Project action / command → Canvas domain state → react-konva renderer
```

Examples: add text, replace an image, change text size, move an element.

Task 02 already gives a command union and a pure reducer. This task builds the **project-level entry point** that chat (client or server) will use. It doesn't make the AI emit commands.

## Goal

A documented and typed boundary:

1. Chat code can dispatch canvas commands through the project workspace API, never through Konva nodes.
2. The server-side edit flow has a planned place to return canvas commands next to (or instead of) an image version.
3. Commands from non-UI sources are validated before they are applied.

## Scope

- `src/entities/canvas/model/commands.schema.ts`: Zod schema for `CanvasCommand` (mirrors 02). It's required because AI/server-sourced commands are untrusted input.
- `src/entities/canvas/model/command-source.ts`: `type CommandSource = 'user' | 'chat'`. Commands are wrapped as `{ command, source }` when dispatched, so later analytics/undo can tell them apart.
- Extend the `ProjectWorkspaceProvider` (widget from 01) with `applyCanvasCommands(commands: unknown[], source)`. It validates with the schema, dispatches valid commands into `CanvasDocumentProvider`, and returns a result `{ applied, rejected }`. This is the **only** function chat code may call.
- Helper for the likely first use-case, "Send chat result to canvas": `add-element` of a completed `edit_version` image (`source: project-version`). Expose it as a small action in the chat turn UI (for example an "Add to canvas" button on completed turns in `editor-chat.tsx`). It's wired through a prop callback so `photo-editor` doesn't import canvas modules.
- Architecture note appended to `docs/llm/project-architecture.md` (or a new `docs/llm/canvas-architecture.md` with the mandatory header). It covers the command flow diagram, the rule that nothing outside `features/canvas-editor` imports Konva, and where a future server response field `canvasCommands?: CanvasCommand[]` would be added to the `POST /api/projects/[id]/edits` response.

## Out of Scope

- An LLM prompt/tool schema that makes Gemini emit canvas commands.
- Server-side application of commands to the persisted document (the client applies them, then autosave persists).
- A chat message model independent of `edit_version`.

## Implementation Notes

- FSD boundaries: `photo-editor` (chat) must not import `canvas-editor`. The widget wires them together, which is allowed (widgets → features).
- Resolve element references by id. Future AI commands will need to know current element ids and summaries. Use the existing `summarizeCanvasDocument(doc)` (`src/entities/canvas/model/summarize-canvas-document.ts`, exported from `@/entities/canvas`). AI Redesign already sends it to Gemini. Do not write a second summary format.
- An AI Redesign request from chat (e.g. "make it more premium") must call the same `RedesignCanvasUseCase` (`POST /api/projects/[id]/canvas/redesign`) and apply the chosen variant through `actions.applyDocument`. Do not create a parallel redesign prompt or pricing path in the chat flow.
- Keep commands idempotent where possible (for example `add-element` with a caller-provided id: adding the same id again is a no-op).

## Acceptance Criteria

- [ ] "Add to canvas" on a completed chat turn adds that image to the canvas, and switching to the Canvas tab shows it.
- [ ] `applyCanvasCommands` rejects malformed commands and reports them without throwing or corrupting state.
- [ ] `photo-editor` has no import of `konva`, `react-konva` or `features/canvas-editor` (grep in CI or `verify:api`).
- [ ] Architecture doc updated with the flow and boundary rules.
- [ ] E2E: completed turn → "Add to canvas" → canvas tab shows +1 element (happy path). Invalid command payload through the test hook is rejected (edge case).

## Dependencies

01, 02, 07 (so added elements persist).

## Risks / Edge Cases

- Commands referencing deleted element ids must be a reported no-op, not an error dialog.
- If commands arrive while the canvas document is still loading (07), queue them until the load completes. Otherwise they are lost when `replace-document` runs.
