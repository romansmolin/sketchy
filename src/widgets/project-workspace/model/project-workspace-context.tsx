'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { apiErrorMessage } from '@/shared/api/client/api-error-message'
import { getProject } from '@/features/photo-editor'

export type ProjectWorkspaceStatus = 'loading' | 'ready' | 'error'

/**
 * Project-level data shared by every workspace tab. Tab-specific state (chat
 * edits, canvas document, credits) is owned by the tab pages themselves.
 */
export type ProjectWorkspaceValue = {
    projectId: string
    name: string | null
    status: ProjectWorkspaceStatus
    /** Server message when `status === 'error'` (e.g. "Project not found" for a 404). */
    error: string | null
}

type LoadResult = {
    projectId: string
    name: string | null
    error: string | null
}

const ProjectWorkspaceContext = createContext<ProjectWorkspaceValue | null>(null)

export function ProjectWorkspaceProvider({
    projectId,
    children,
}: {
    projectId: string
    children: ReactNode
}) {
    const [result, setResult] = useState<LoadResult | null>(null)

    useEffect(() => {
        let cancelled = false
        getProject(projectId)
            .then(({ project }) => {
                if (!cancelled) setResult({ projectId, name: project.name, error: null })
            })
            .catch((error: unknown) => {
                if (!cancelled) {
                    setResult({
                        projectId,
                        name: null,
                        error: apiErrorMessage(error) ?? 'Failed to load project',
                    })
                }
            })
        return () => {
            cancelled = true
        }
    }, [projectId])

    // A result for a previous projectId is stale: treat it as still loading.
    const current = result?.projectId === projectId ? result : null
    const value: ProjectWorkspaceValue = {
        projectId,
        name: current?.name ?? null,
        status: !current ? 'loading' : current.error ? 'error' : 'ready',
        error: current?.error ?? null,
    }

    return <ProjectWorkspaceContext.Provider value={value}>{children}</ProjectWorkspaceContext.Provider>
}

export function useProjectWorkspace(): ProjectWorkspaceValue {
    const context = useContext(ProjectWorkspaceContext)
    if (!context) {
        throw new Error('useProjectWorkspace must be used inside ProjectWorkspaceProvider')
    }
    return context
}
