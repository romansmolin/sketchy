'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { apiErrorMessage } from '@/shared/api/client/api-error-message'
import {
    createProjectCanvas,
    deleteProjectCanvas,
    listProjectCanvases,
    projectVersionImageUrl,
    saveCanvas,
    type ProjectCanvasImageDto,
    type ProjectCanvasSummaryDto,
} from '../api/client/services/canvas.service'
import { CanvasSaveQueue, type CanvasSaveEvent } from './canvas-save-queue'
import { loadProjectImageContent, measureImage } from './measure-image'
import { CanvasSessionStore } from './canvas-session-store'
import { createEmptyCanvasDocument } from './create-canvas-document'
import { createFirstCanvasDocument } from './create-first-canvas-document'
import { useCanvasDocument } from './use-canvas-document'
import type { CanvasDocument, CanvasDocumentActions, CanvasHistoryControls, CanvasImageContent } from './types'

export type ProjectCanvasStatus = 'loading' | 'ready' | 'error'
export type ProjectCanvasSaveStatus = 'idle' | 'saving' | 'saved' | 'error'

/** One canvas (creative) of the project. */
export interface ProjectCanvasEntry {
    id: string
    name: string
    position: number
    /** Latest known document (live for the active canvas); null when the stored data is invalid. */
    document: CanvasDocument | null
}

export interface UseProjectCanvasOptions {
    /** Canvas to open first (e.g. from the URL); falls back to the primary canvas. */
    initialCanvasId?: string | null
    /** Format (preset id) for the project's very first canvas, when it has none yet. */
    initialPresetId?: string | null
}

export interface UseProjectCanvasResult {
    status: ProjectCanvasStatus
    error: string | null
    /** The active canvas' document. */
    document: CanvasDocument | null
    /** Save state of the active canvas. */
    saveStatus: ProjectCanvasSaveStatus
    /** Edits and undo/redo apply to the active canvas only. */
    actions: CanvasDocumentActions
    history: CanvasHistoryControls
    /** Project images the canvas may use (completed versions), oldest first. */
    images: ProjectCanvasImageDto[]
    /**
     * Measures a project version's image and adds it to the canvas. Resolves to the new
     * element id, or null when the version is unknown, the image fails to load or the
     * canvas is not ready.
     */
    addVersionImage: (versionId: string) => Promise<string | null>
    /** Measures a project version's image for placement; null when unknown or it fails to load. */
    loadVersionImage: (versionId: string) => Promise<CanvasImageContent | null>
    /** All canvases of the project, primary first. */
    canvases: ProjectCanvasEntry[]
    activeCanvasId: string | null
    /** Switches the edited canvas; unsaved changes of the current one are saved first. */
    selectCanvas: (canvasId: string) => void
    /** Copies the active canvas into a new one and opens it. Rejects with the API error. */
    duplicateCanvas: () => Promise<string>
    /** Deletes a canvas (never the last one). Rejects with the API error. */
    deleteCanvas: (canvasId: string) => Promise<void>
    /** Adds canvases created elsewhere (e.g. a creative series) to the list. */
    appendCanvases: (canvases: ProjectCanvasSummaryDto[]) => void
}

const AUTOSAVE_DELAY_MS = 800

interface LoadState {
    projectId: string
    status: 'ready' | 'error'
    error: string | null
    images: ProjectCanvasImageDto[]
}

const NO_IMAGES: ProjectCanvasImageDto[] = []

const toEntry = ({ id, name, position, document }: ProjectCanvasSummaryDto): ProjectCanvasEntry => ({
    id,
    name,
    position,
    document,
})

class CanvasLoadError extends Error {}

/**
 * Loads the project's canvases (seeding the first one from the latest project image) and edits
 * one of them at a time. Autosave is debounced per canvas and always targets the canvas the
 * change belongs to; undo/redo history is kept per canvas across switches.
 */
export function useProjectCanvas(
    projectId: string,
    { initialCanvasId = null, initialPresetId = null }: UseProjectCanvasOptions = {}
): UseProjectCanvasResult {
    const { document, replaceDocument, exportHistory, restoreHistory, actions, history } = useCanvasDocument(null)
    const [loadState, setLoadState] = useState<LoadState | null>(null)
    const [canvases, setCanvases] = useState<ProjectCanvasEntry[]>([])
    const [activeCanvasId, setActiveCanvasId] = useState<string | null>(null)
    const [saveEvents, setSaveEvents] = useState<Record<string, CanvasSaveEvent>>({})

    const queueRef = useRef<CanvasSaveQueue | null>(null)
    const [sessions] = useState(() => new CanvasSessionStore())
    const canvasesRef = useRef<ProjectCanvasEntry[]>([])
    const activeIdRef = useRef<string | null>(null)
    const initialCanvasIdRef = useRef(initialCanvasId)
    const initialPresetIdRef = useRef(initialPresetId)
    /** Document as opened; only changes beyond it are saved. */
    const loadedDocumentRef = useRef<CanvasDocument | null>(null)
    /** True once the user changed the opened document (undo back to it must still save). */
    const editedSinceLoadRef = useRef(false)

    useEffect(() => {
        canvasesRef.current = canvases
    }, [canvases])

    /** Makes `canvasId` the edited canvas with the given history (no saving, no parking). */
    const openCanvas = useCallback(
        (canvasId: string, present: CanvasDocument, resume?: Parameters<typeof restoreHistory>[0]) => {
            loadedDocumentRef.current = present
            editedSinceLoadRef.current = false
            activeIdRef.current = canvasId
            setActiveCanvasId(canvasId)
            if (resume) restoreHistory(resume)
            else replaceDocument(present)
        },
        [replaceDocument, restoreHistory]
    )

    // Load (or seed) the canvases whenever the project changes.
    useEffect(() => {
        const controller = new AbortController()
        const { signal } = controller
        const queue = new CanvasSaveQueue({
            save: (canvasId, doc) => saveCanvas(projectId, canvasId, doc),
            delayMs: AUTOSAVE_DELAY_MS,
            onEvent: (canvasId, event) => setSaveEvents((current) => ({ ...current, [canvasId]: event })),
        })
        queueRef.current = queue
        sessions.clear()

        const seedFromImage = async (
            baseImage: ProjectCanvasImageDto | null,
            presetId: string | null = null
        ): Promise<CanvasDocument> => {
            if (!baseImage) throw new CanvasLoadError('This project has no image yet')
            let size: { width: number; height: number }
            try {
                size = await measureImage(projectVersionImageUrl(projectId, baseImage.versionId))
            } catch {
                throw new CanvasLoadError('Could not load the project image')
            }
            return createFirstCanvasDocument(
                {
                    src: baseImage.url,
                    versionId: baseImage.versionId,
                    naturalWidth: size.width,
                    naturalHeight: size.height,
                },
                presetId
            )
        }

        const load = async () => {
            let images: ProjectCanvasImageDto[] = NO_IMAGES
            try {
                const result = await listProjectCanvases(projectId, signal)
                images = result.images ?? NO_IMAGES
                let entries = result.canvases.map(toEntry)
                if (entries.length === 0) {
                    const seed = await seedFromImage(result.baseImage, initialPresetIdRef.current)
                    if (signal.aborted) return
                    entries = [toEntry(await createProjectCanvas(projectId, { name: 'Main', document: seed }))]
                }
                if (signal.aborted) return

                const initial = entries.find((entry) => entry.id === initialCanvasIdRef.current) ?? entries[0]
                // Stored data that no longer validates is re-seeded, as for a new canvas.
                const present = initial.document ?? (await seedFromImage(result.baseImage))
                if (signal.aborted) return

                canvasesRef.current = entries
                setCanvases(entries)
                openCanvas(initial.id, present)
                setLoadState({ projectId, status: 'ready', error: null, images })
            } catch (error) {
                if (signal.aborted) return
                setLoadState({
                    projectId,
                    status: 'error',
                    error:
                        error instanceof CanvasLoadError
                            ? error.message
                            : (apiErrorMessage(error) ?? 'Could not load the canvas'),
                    images,
                })
            }
        }

        void load()
        return () => {
            controller.abort()
            // Never lose pending edits on unmount or project switch.
            void queue.flush()
        }
    }, [projectId, openCanvas, sessions])

    // Save pending edits when the tab is hidden (closing, switching apps).
    useEffect(() => {
        const handleVisibility = () => {
            if (window.document.visibilityState === 'hidden') void queueRef.current?.flush()
        }
        window.document.addEventListener('visibilitychange', handleVisibility)
        return () => window.document.removeEventListener('visibilitychange', handleVisibility)
    }, [])

    const isReady = loadState?.projectId === projectId && loadState.status === 'ready'

    // Schedule a debounced save of the active canvas for user changes (never for a freshly opened one).
    useEffect(() => {
        if (!isReady || !document || !activeCanvasId) return
        if (document === loadedDocumentRef.current && !editedSinceLoadRef.current) return
        editedSinceLoadRef.current = true
        queueRef.current?.schedule(activeCanvasId, document)
    }, [document, activeCanvasId, isReady])

    /** Parks the active canvas (history + latest document) and saves its pending edits now. */
    const parkActiveCanvas = useCallback(() => {
        const current = activeIdRef.current
        if (!current) return
        const parked = exportHistory()
        sessions.stash(current, parked)
        setCanvases((list) =>
            list.map((entry) => (entry.id === current ? { ...entry, document: parked.present } : entry))
        )
        void queueRef.current?.flush(current)
    }, [exportHistory, sessions])

    const resumeCanvas = useCallback(
        (entry: ProjectCanvasEntry) => {
            const resumed = sessions.resume(entry.id, entry.document ?? createEmptyCanvasDocument())
            openCanvas(entry.id, resumed.present ?? createEmptyCanvasDocument(), resumed)
        },
        [openCanvas, sessions]
    )

    const selectCanvas = useCallback(
        (canvasId: string) => {
            if (!isReady || canvasId === activeIdRef.current) return
            const target = canvasesRef.current.find((entry) => entry.id === canvasId)
            if (!target) return
            parkActiveCanvas()
            resumeCanvas(target)
        },
        [isReady, parkActiveCanvas, resumeCanvas]
    )

    const appendCanvases = useCallback((created: ProjectCanvasSummaryDto[]) => {
        setCanvases((list) => {
            const known = new Set(list.map((entry) => entry.id))
            const next = [...list, ...created.filter((canvas) => !known.has(canvas.id)).map(toEntry)]
            canvasesRef.current = next
            return next
        })
    }, [])

    const duplicateCanvas = useCallback(async (): Promise<string> => {
        const current = canvasesRef.current.find((entry) => entry.id === activeIdRef.current)
        const present = exportHistory().present
        if (!current || !present) throw new Error('The canvas is not ready')
        const created = await createProjectCanvas(projectId, { name: `${current.name} copy`, document: present })
        appendCanvases([created])
        selectCanvas(created.id)
        return created.id
    }, [appendCanvases, exportHistory, projectId, selectCanvas])

    const deleteCanvas = useCallback(
        async (canvasId: string): Promise<void> => {
            await deleteProjectCanvas(projectId, canvasId)
            queueRef.current?.discard(canvasId)
            sessions.forget(canvasId)

            const list = canvasesRef.current
            const index = list.findIndex((entry) => entry.id === canvasId)
            const remaining = list.filter((entry) => entry.id !== canvasId)
            canvasesRef.current = remaining
            setCanvases(remaining)

            if (canvasId === activeIdRef.current && remaining.length > 0) {
                // Open the neighbour; the deleted canvas is not parked or saved.
                resumeCanvas(remaining[Math.min(Math.max(index, 0), remaining.length - 1)])
            }
        },
        [projectId, resumeCanvas, sessions]
    )

    const images = loadState?.projectId === projectId ? loadState.images : NO_IMAGES

    const loadVersionImage = useCallback(
        async (versionId: string): Promise<CanvasImageContent | null> => {
            const image = images.find((candidate) => candidate.versionId === versionId)
            if (!image) return null
            try {
                return await loadProjectImageContent(projectId, image)
            } catch (error) {
                console.error('Could not load the project image:', error)
                return null
            }
        },
        [images, projectId]
    )

    const addVersionImage = useCallback(
        async (versionId: string): Promise<string | null> => {
            if (!isReady) return null
            const image = await loadVersionImage(versionId)
            if (!image) return null
            return actions.addImage({
                src: image.src,
                versionId,
                naturalWidth: image.naturalWidth,
                naturalHeight: image.naturalHeight,
            })
        },
        [actions, isReady, loadVersionImage]
    )

    const status: ProjectCanvasStatus = loadState?.projectId === projectId ? loadState.status : 'loading'
    const activeDocument = status === 'ready' ? document : null

    // The active entry always shows the live document (e.g. for thumbnails).
    const liveCanvases = useMemo(
        () =>
            canvases.map((entry) =>
                entry.id === activeCanvasId && activeDocument ? { ...entry, document: activeDocument } : entry
            ),
        [canvases, activeCanvasId, activeDocument]
    )

    const saveEvent = activeCanvasId ? saveEvents[activeCanvasId] : undefined

    return {
        status,
        error: status === 'error' ? (loadState?.error ?? null) : null,
        document: activeDocument,
        saveStatus: saveEvent ?? 'idle',
        actions,
        history,
        images,
        addVersionImage,
        loadVersionImage,
        canvases: status === 'ready' ? liveCanvases : [],
        activeCanvasId: status === 'ready' ? activeCanvasId : null,
        selectCanvas,
        duplicateCanvas,
        deleteCanvas,
        appendCanvases,
    }
}
