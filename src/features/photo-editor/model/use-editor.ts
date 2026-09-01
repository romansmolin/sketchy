import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { apiErrorMessage, apiErrorStatus } from '@/shared/api/client/api-error-message'
import {
    applyEdit,
    getProject,
    versionDownloadHref,
    type ProjectDto,
    type VersionDto,
} from '../api/client/services/project.service'

type UseEditorOptions = {
    onAfterEdit?: () => void | Promise<void>
}

export function useEditor(projectId: string, options: UseEditorOptions = {}) {
    const [project, setProject] = useState<ProjectDto | null>(null)
    const [versions, setVersions] = useState<VersionDto[]>([])
    const [activeVersionId, setActiveVersionId] = useState<string | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [isEditing, setIsEditing] = useState(false)
    const [pendingPrompt, setPendingPrompt] = useState<string | null>(null)
    const [insufficientOpen, setInsufficientOpen] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const optionsRef = useRef(options)
    optionsRef.current = options

    const load = useCallback(async () => {
        try {
            const { project: p, versions: v } = await getProject(projectId)
            setError(null)
            setProject(p)
            setVersions(v)
            setActiveVersionId((current) => {
                if (current && v.some((x) => x.id === current)) return current
                const latestCompleted = [...v].reverse().find((x) => x.status === 'completed')
                return latestCompleted?.id ?? v[0]?.id ?? null
            })
        } catch (err) {
            setError(apiErrorMessage(err) ?? 'Failed to load project')
        } finally {
            setIsLoading(false)
        }
    }, [projectId])

    useEffect(() => {
        void load()
    }, [load])

    const rootVersion = useMemo(
        () => versions.find((v) => v.parentVersionId === null) ?? null,
        [versions],
    )

    const activeVersion = useMemo(
        () => versions.find((v) => v.id === activeVersionId) ?? null,
        [versions, activeVersionId],
    )

    const canUndo = Boolean(activeVersion?.parentVersionId)

    const redoTarget = useMemo(() => {
        if (!activeVersionId) return null
        return (
            versions.find(
                (v) => v.parentVersionId === activeVersionId && v.status === 'completed',
            ) ?? null
        )
    }, [versions, activeVersionId])

    const undo = useCallback(() => {
        if (activeVersion?.parentVersionId) setActiveVersionId(activeVersion.parentVersionId)
    }, [activeVersion])

    const redo = useCallback(() => {
        if (redoTarget) setActiveVersionId(redoTarget.id)
    }, [redoTarget])

    const selectVersion = useCallback((id: string) => {
        setActiveVersionId(id)
    }, [])

    const sendPrompt = useCallback(
        async (prompt: string) => {
            const trimmed = prompt.trim()
            if (!trimmed || isEditing || !activeVersionId) return

            setIsEditing(true)
            setPendingPrompt(trimmed)
            try {
                const { version } = await applyEdit(projectId, trimmed, activeVersionId)
                setVersions((current) => [...current, version])
                // A text-only reply (clarifying question) comes back as a failed
                // version with no image — keep the canvas on the current image.
                if (version.status === 'completed') setActiveVersionId(version.id)
            } catch (err) {
                if (apiErrorStatus(err) === 400 && apiErrorMessage(err) === 'Insufficient credits') {
                    setInsufficientOpen(true)
                } else {
                    toast.error(apiErrorMessage(err) ?? 'Edit failed')
                    await load() // pick up the failed version row for the chat
                }
            } finally {
                // Clear the pending bubble before the balance round-trip so the
                // prompt does not briefly render twice.
                setPendingPrompt(null)
                setIsEditing(false)
                // Balance refreshes after every edit attempt, success or not.
                await optionsRef.current.onAfterEdit?.()
            }
        },
        [projectId, activeVersionId, isEditing, load],
    )

    const download = useCallback(() => {
        if (!activeVersionId) return
        const link = document.createElement('a')
        link.href = versionDownloadHref(projectId, activeVersionId)
        link.rel = 'noopener'
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
    }, [projectId, activeVersionId])

    return {
        project,
        versions,
        rootVersion,
        activeVersion,
        activeVersionId,
        isLoading,
        isEditing,
        pendingPrompt,
        insufficientOpen,
        closeInsufficient: () => setInsufficientOpen(false),
        error,
        selectVersion,
        undo,
        redo,
        canUndo,
        canRedo: Boolean(redoTarget),
        sendPrompt,
        download,
    }
}
