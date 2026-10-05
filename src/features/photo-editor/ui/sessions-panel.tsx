'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ImageIcon, PanelRight, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/shared/lib/css/utils'
import { Button } from '@/shared/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/shared/ui/sheet'
import { Skeleton } from '@/shared/ui/skeleton'
import { formatRelativeTime } from '../model/format-relative-time'
import { useProjects } from '../model/use-projects'

/** Wording and links of the list; defaults are AI Chat's sessions. Canvas shows the same projects as designs. */
export interface ProjectsPanelOptions {
    title?: string
    newLabel?: string
    newHref?: string
    hrefFor?: (projectId: string) => string
    emptyText?: string
    /**
     * Runs instead of navigating when the user is already on `newHref` (a link to the current page
     * would do nothing) — e.g. open the photo picker of the empty editor.
     */
    onNewHere?: () => void
}

const CHAT_PANEL: Required<Omit<ProjectsPanelOptions, 'onNewHere'>> & Pick<ProjectsPanelOptions, 'onNewHere'> = {
    title: 'Sessions',
    newLabel: 'New chat',
    newHref: '/editor',
    hrefFor: (projectId) => `/editor/${projectId}/chat`,
    emptyText: 'No sessions yet',
}

interface SessionsListProps {
    activeProjectId?: string
    /** Called after a row is opened (closes the mobile sheet). */
    onNavigate?: () => void
    options: typeof CHAT_PANEL
}

function SessionsList({ activeProjectId, onNavigate, options }: SessionsListProps) {
    const router = useRouter()
    const pathname = usePathname()
    const { projects, isLoading, hasError, retry, remove } = useProjects()
    const [confirmingId, setConfirmingId] = useState<string | null>(null)

    const handleDelete = async (id: string) => {
        setConfirmingId(null)
        await remove(id)
        if (id === activeProjectId) router.push(options.newHref)
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-3">
                <h2 className="text-sm font-semibold">{options.title}</h2>
                <Button asChild size="sm" variant="outline">
                    <Link
                        href={options.newHref}
                        onClick={(event) => {
                            if (pathname === options.newHref && options.onNewHere) {
                                event.preventDefault()
                                options.onNewHere()
                            }
                            onNavigate?.()
                        }}
                        data-testid="sessions-new-chat"
                    >
                        <Plus />
                        {options.newLabel}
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
                        Couldn&apos;t load the list.
                        <Button size="xs" variant="outline" onClick={retry}>
                            Retry
                        </Button>
                    </div>
                ) : projects.length === 0 ? (
                    <p className="p-2 text-sm text-muted-foreground">{options.emptyText}</p>
                ) : (
                    <ul className="flex flex-col gap-0.5">
                        {projects.map((project) => {
                            const active = project.id === activeProjectId
                            return (
                                <li key={project.id} className="group relative" data-testid="session-row">
                                    <Link
                                        href={options.hrefFor(project.id)}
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

interface PanelProps extends ProjectsPanelOptions {
    activeProjectId?: string
    className?: string
}

/** Right-hand list of past projects (≥ lg). */
export function SessionsPanel({ activeProjectId, className, ...options }: PanelProps) {
    return (
        <aside
            className={cn('hidden w-72 shrink-0 flex-col border-l border-border bg-background lg:flex', className)}
            data-testid="sessions-panel"
        >
            <SessionsList activeProjectId={activeProjectId} options={{ ...CHAT_PANEL, ...options }} />
        </aside>
    )
}

/** Button that opens the same list in a sheet (< lg). */
export function SessionsToggle({ activeProjectId, className, ...options }: PanelProps) {
    const [open, setOpen] = useState(false)
    const merged = { ...CHAT_PANEL, ...options }
    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
                <Button variant="outline" size="sm" className={cn('lg:hidden', className)} data-testid="sessions-toggle">
                    <PanelRight />
                    {merged.title}
                </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-80 gap-0 p-0" data-testid="sessions-sheet">
                <SheetHeader className="sr-only">
                    <SheetTitle>{merged.title}</SheetTitle>
                </SheetHeader>
                <SessionsList activeProjectId={activeProjectId} onNavigate={() => setOpen(false)} options={merged} />
            </SheetContent>
        </Sheet>
    )
}
