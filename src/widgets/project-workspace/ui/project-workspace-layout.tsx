'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { ProjectWorkspaceProvider, useProjectWorkspace } from '../model/project-workspace-context'
import { WorkspaceTabs } from './workspace-tabs'

type ProjectWorkspaceLayoutProps = {
    projectId: string
    children: ReactNode
}

export function ProjectWorkspaceLayout({ projectId, children }: ProjectWorkspaceLayoutProps) {
    return (
        <ProjectWorkspaceProvider projectId={projectId}>
            <WorkspaceFrame>{children}</WorkspaceFrame>
        </ProjectWorkspaceProvider>
    )
}

function WorkspaceFrame({ children }: { children: ReactNode }) {
    const { projectId, name, status, error } = useProjectWorkspace()
    // Canvas goes back to its designs; the chat tab shows the sessions on screen, so it needs no back link.
    const inCanvas = /\/canvas\/?$/.test(usePathname())

    return (
        // Fill the viewport inside the shell; `md:` subtracts SidebarInset's inset margin (m-2).
        <div
            className="flex h-svh min-h-0 flex-col overflow-hidden md:h-[calc(100svh-1rem)]"
            data-testid="project-workspace"
        >
            <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-2 sm:gap-3 sm:px-4">
                {inCanvas ? (
                    <>
                        <Button asChild variant="ghost" size="sm" className="shrink-0 text-muted-foreground">
                            <Link href="/canvas" aria-label="All designs" data-testid="workspace-back">
                                <ArrowLeft /> <span className="hidden sm:inline">All designs</span>
                            </Link>
                        </Button>
                        <span className="h-5 w-px bg-border" aria-hidden="true" />
                    </>
                ) : null}
                <h1
                    className="min-w-0 flex-1 truncate text-sm font-semibold"
                    data-testid="workspace-project-name"
                >
                    {status === 'ready' ? name : null}
                </h1>
                {/* Tabs only once the project is confirmed ours — never for a foreign/missing id. */}
                {status === 'ready' && <WorkspaceTabs projectId={projectId} />}
            </header>

            {status === 'loading' && (
                <div className="flex flex-1 items-center justify-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" /> Loading...
                </div>
            )}
            {status === 'error' && (
                <div
                    className="flex flex-1 flex-col items-center justify-center gap-3 text-sm text-muted-foreground"
                    data-testid="workspace-error"
                >
                    <p>{error}</p>
                    <Button asChild variant="outline" size="sm">
                        <Link href={inCanvas ? '/canvas' : '/editor'}>Back to {inCanvas ? 'designs' : 'sessions'}</Link>
                    </Button>
                </div>
            )}
            {status === 'ready' && <div className="flex min-h-0 flex-1 flex-col">{children}</div>}
        </div>
    )
}
