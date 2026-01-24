# shadcn Wrappers

**Purpose**: Define how to create, place, and use shared UI wrappers around `shadcn/ui` primitives in this boilerplate.
**Audience**: Frontend developers and LLMs creating reusable UI components.
**Last Updated**: 2026-01-24
**Related Docs**:

-   [shadcn/ui Usage](./shadcn-usage.md)
-   [Folder Structure](./folder-structure.md)
-   [Naming Conventions](./naming-conventions.md)
-   [Client vs Server Separation](./client-vs-server.md)

---

## Table of Contents

-   [Definition](#definition)
-   [Goals](#goals)
-   [Non-Goals](#non-goals)
-   [Placement and Ownership](#placement-and-ownership)
-   [Import Rules](#import-rules)
-   [Wrapper Design Rules](#wrapper-design-rules)
-   [Controlled vs Uncontrolled Components](#controlled-vs-uncontrolled-components)
-   [Props and API Rules](#props-and-api-rules)
-   [Styling Rules](#styling-rules)
-   [Accessibility Rules](#accessibility-rules)
-   [Public API Exports](#public-api-exports)
-   [Complete Example: Generic Dialog Wrapper](#complete-example-generic-dialog-wrapper)
-   [Patterns to Follow](#patterns-to-follow)
-   [Anti-Patterns to Avoid](#anti-patterns-to-avoid)
-   [Checklist](#checklist)

---

## Definition

A **wrapper** is a shared UI component built on top of one or more `shadcn/ui` primitives to provide a stable, consistent API across the app.

A wrapper must be:

-   UI-only (no business logic)
-   reusable across multiple slices (`widgets/`, `features/`, `entities/` UI)
-   stable in props (LLM-friendly)

---

## Goals

Wrappers exist to:

-   standardize styling defaults
-   reduce repeated boilerplate (composition, layout, common props)
-   enforce consistent UX and accessibility defaults
-   provide a stable import path (`@/shared/ui`)

---

## Non-Goals

Wrappers must not:

-   fetch data
-   access the database
-   call server-only SDKs (OpenAI, S3, Prisma)
-   contain business rules (authorization, pricing, scheduling logic)
-   import from `entities/` or `features/`

---

## Placement and Ownership

Wrappers belong to `shared/ui`.

Canonical placement:

-   `src/shared/ui/atoms/<wrapper-name>/<wrapper-name>.tsx`

Wrapper types:

-   **Atoms**: small reusable wrappers (dialog, drawer, button variants)
-   **Layouts**: reusable layouts (dashboard layout shells)

Rules:

-   A wrapper is never placed in `widgets/`, because widgets are page-level compositions.
-   A wrapper is never placed in `features/` or `entities/`, because those slices may be imported by widgets.

---

## Import Rules

### Consumer import rule (hard rule)

Consumers outside `shared/ui` must import wrappers only from:

-   `@/shared/ui`

### Internal wrapper import rule (allowed exception)

Wrappers inside `src/shared/ui/**` may deep-import shadcn primitives from:

-   `src/shared/ui/components/**`

Rationale:

-   prevents circular imports if `shared/ui/index.ts` re-exports both primitives and wrappers.

[TODO: Confirm whether shadcn primitives are exported from `src/shared/ui/components/*` or another folder in this repo.]

---

## Wrapper Design Rules

-   One wrapper per folder.
-   One primary export per wrapper file.
-   Keep wrapper logic “presentation + composition” only.
-   Always allow `className` override.
-   Prefer explicit props over `...props` when the wrapper intends to standardize behavior.

---

## Controlled vs Uncontrolled Components

Many shadcn primitives support controlled and uncontrolled usage.

Rules:

-   If a wrapper accepts a controlled prop (e.g., `open`/`value`), it must also accept the corresponding change handler.
-   If the controlled prop is provided without the handler, the wrapper must not silently break expected behavior.

For dialog-like wrappers:

-   Controlled: `dialogOpen` + `onDialogOpenChange`
-   Uncontrolled: omit both props

---

## Props and API Rules

-   Prefer stable, descriptive prop names.
-   Avoid passing `children` when the wrapper enforces structure; use named slots:
    -   `headerTitle`, `headerDescription`, `content`, `footer`
-   Expose “escape hatches” only when necessary:
    -   `onEscapeKeyDown`
    -   `onPointerDownOutside`

Rules:

-   Do not expose internal primitive instances.
-   Do not leak `AxiosResponse`, server objects, or domain entities.

---

## Styling Rules

-   Tailwind is the primary styling method.
-   Wrappers must provide consistent defaults.
-   `className` must be merged using the repo standard `cn` helper.

Rules:

-   Avoid large inline class strings repeated across many files; wrappers are the place to centralize.
-   Avoid global CSS for wrapper styling unless required.

---

## Accessibility Rules

-   Do not remove or bypass shadcn accessibility behaviors.
-   Wrappers must preserve keyboard interaction, focus trapping, and semantics.

Rules:

-   Do not remove visible focus states.
-   Do not alter dialog semantics (role, aria attributes) unless you fully understand the impact.

---

## Public API Exports

Wrappers must be re-exported from:

-   `src/shared/ui/index.ts`

Rules:

-   Consumers must not deep-import wrapper file paths.
-   `index.ts` must export only the public surface.

---

## Complete Example: Generic Dialog Wrapper

This is a complete wrapper implementation for a dialog, based on shadcn primitives.

### File

`src/shared/ui/atoms/generic-dialog/generic-dialog.tsx`

```tsx
import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

// NOTE:
// This wrapper lives inside `shared/ui`, so it may deep-import shadcn primitives
// to avoid circular imports from `@/shared/ui`.
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/shared/ui/components/dialog'

type DialogContentProps = React.ComponentProps<typeof DialogContent>

type GenericDialogProps = {
    dialogTriggerComp?: ReactNode
    dialogContent: ReactNode
    dialogHeaderTitle: string
    dialogHeaderDescription: string
    dialogFooter?: ReactNode
    className?: string
    dialogOpen?: boolean
    onDialogOpenChange?: (isOpen: boolean) => void
    onEscapeKeyDown?: DialogContentProps['onEscapeKeyDown']
    onPointerDownOutside?: DialogContentProps['onPointerDownOutside']
}

export const GenericDialog = ({
    dialogTriggerComp,
    dialogContent,
    dialogFooter,
    dialogHeaderTitle,
    dialogHeaderDescription,
    className = '',
    dialogOpen,
    onDialogOpenChange,
    onEscapeKeyDown,
    onPointerDownOutside,
}: GenericDialogProps) => {
    return (
        <Dialog open={dialogOpen} onOpenChange={onDialogOpenChange}>
            {dialogTriggerComp ? <DialogTrigger asChild>{dialogTriggerComp}</DialogTrigger> : null}

            <DialogContent
                className={cn('w-[98%] max-h-[90%] overflow-y-scroll xs:w-[unset]', className)}
                onEscapeKeyDown={onEscapeKeyDown}
                onPointerDownOutside={onPointerDownOutside}
            >
                <DialogHeader>
                    <DialogTitle className="text-2xl text-primary">{dialogHeaderTitle}</DialogTitle>
                    <DialogDescription className="text-justify">
                        {dialogHeaderDescription}
                    </DialogDescription>
                </DialogHeader>

                <div className="flex pt-4 max-w-[100%] w-full overflow-hidden">{dialogContent}</div>

                {dialogFooter ? <DialogFooter>{dialogFooter}</DialogFooter> : null}
            </DialogContent>
        </Dialog>
    )
}
```

### Public export

`src/shared/ui/index.ts`

```ts
export { GenericDialog } from './atoms/generic-dialog/generic-dialog'
```

### Notes for adapting an existing codebase

If your current dialog primitive is exported via a barrel such as `@/shared/ui/dialog`, you must ensure it does not create a circular import when you add wrapper exports.

Recommended rule:

-   Wrappers inside `shared/ui` deep-import primitives from `shared/ui/components/**`.
-   Everything outside `shared/ui` imports from `@/shared/ui`.

---

## Patterns to Follow

-   Create wrappers for repeated UI patterns (dialogs, drawers, toasts, confirm modals).
-   Use named slot props to keep usage consistent.
-   Keep wrappers UI-only and reusable.
-   Always expose `className` and merge it with `cn`.

---

## Anti-Patterns to Avoid

-   Calling APIs inside wrappers.
-   Importing domain logic into wrappers.
-   Deep-importing wrapper paths from other slices.
-   Exporting wrappers from entity/feature slices.
-   Wrappers that simply re-export primitives without adding value.

---

## Checklist

Before merging a wrapper:

-   [ ] File is under `src/shared/components/**` and uses kebab-case.
-   [ ] Wrapper has no business logic and no data fetching.
-   [ ] Wrapper does not import from `entities/` or `features/`.
-   [ ] Wrapper is exported from `src/shared/ui/index.ts`.
-   [ ] Consumers import wrapper from `@/shared/ui` only.
-   [ ] Defaults are consistent and overridable via `className`.
-   [ ] Accessibility behavior is preserved.
