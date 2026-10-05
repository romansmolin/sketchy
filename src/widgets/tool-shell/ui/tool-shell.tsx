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
