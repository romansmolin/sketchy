'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ImageIcon, Trash2 } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { useProjects } from '../model/use-projects'

type ProjectSessionListProps = {
    title?: string
    emptyText?: string
    /** Where a project card leads; defaults to the AI Chat workspace. */
    hrefFor?: (projectId: string) => string
    /** Handles opening a project instead of navigating to `hrefFor` (e.g. start a tool session first). */
    onOpen?: (projectId: string) => void
    /** Two-column grid for narrow containers (e.g. a side column). */
    compact?: boolean
}

const chatHref = (projectId: string) => `/editor/${projectId}/chat`

/** Projects with thumbnails and delete-with-confirm. */
export function ProjectSessionList({
    title = 'Your sessions',
    emptyText = 'No sessions yet',
    hrefFor = chatHref,
    onOpen,
    compact = false,
}: ProjectSessionListProps) {
    const { projects, isLoading, remove } = useProjects()
    const [confirmingId, setConfirmingId] = useState<string | null>(null)

    const handleDelete = async (id: string) => {
        setConfirmingId(null)
        await remove(id)
    }

    return (
        <section className="space-y-3" data-testid="editor-sessions">
            <h2 className="text-sm font-semibold">{title}</h2>
            {isLoading && <p className="text-sm text-muted-foreground">Loading...</p>}
            {!isLoading && projects.length === 0 && (
                <p className="text-sm text-muted-foreground">{emptyText}</p>
            )}
            <ul
                className={
                    compact
                        ? 'grid grid-cols-2 gap-3'
                        : 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
                }
            >
                {projects.map((project) => (
                    <li key={project.id} className="group relative" data-testid="editor-session">
                        <Link
                            href={hrefFor(project.id)}
                            onClick={
                                onOpen
                                    ? (event) => {
                                          event.preventDefault()
                                          onOpen(project.id)
                                      }
                                    : undefined
                            }
                            className="block overflow-hidden rounded-xl border border-border bg-card transition-colors hover:bg-accent"
                        >
                            <span className="flex aspect-square items-center justify-center overflow-hidden bg-muted">
                                {project.thumbnailUrl ? (
                                    <img
                                        src={project.thumbnailUrl}
                                        alt=""
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <ImageIcon className="size-6 text-muted-foreground" />
                                )}
                            </span>
                            <span className="block truncate px-3 py-2 text-sm">{project.name}</span>
                        </Link>
                        {confirmingId === project.id ? (
                            <span className="absolute right-2 top-2 flex gap-1 rounded-md bg-background/90 p-1 shadow-xs">
                                <Button
                                    type="button"
                                    size="xs"
                                    variant="outline"
                                    onClick={() => setConfirmingId(null)}
                                >
                                    No
                                </Button>
                                <Button
                                    type="button"
                                    size="xs"
                                    variant="destructive"
                                    onClick={() => handleDelete(project.id)}
                                    data-testid="session-delete-confirm"
                                >
                                    Yes
                                </Button>
                            </span>
                        ) : (
                            <Button
                                type="button"
                                size="icon-sm"
                                variant="outline"
                                aria-label="Delete session"
                                onClick={() => setConfirmingId(project.id)}
                                className="absolute right-2 top-2 bg-background/90 text-muted-foreground hover:text-destructive focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                                data-testid="session-delete"
                            >
                                <Trash2 />
                            </Button>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    )
}
