'use client'

import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import {
    CanvasWorkspace,
    InsufficientCreditsModal,
    isInsufficientCredits,
    useCanvasExport,
    type CanvasPendingAction,
    type CanvasRedesignOutcome,
    type CanvasRedesignRequest,
    type CanvasSetControls,
    type CanvasWorkspaceServices,
} from '@/features/canvas-editor'
import { useCreditBalance } from '@/features/credit-balance'
import {
    projectVersionImageUrl,
    redesignProjectCanvas,
    removeCanvasImageBackground,
    useProjectCanvas,
    type CanvasImageElement,
} from '@/entities/canvas'
import { apiErrorMessage, apiErrorStatus } from '@/shared/api/client/api-error-message'
import {
    CANVAS_AI_REDESIGN_COST_CREDITS,
    CANVAS_AI_REDESIGN_VARIANT_COUNT,
    CANVAS_HD_EXPORT_COST_CREDITS,
    CANVAS_HD_EXPORT_PIXEL_RATIO,
    CANVAS_REMOVE_BACKGROUND_COST_CREDITS,
} from '@/shared/config/canvas-pricing.config'

interface ProjectCanvasPageProps {
    projectId: string
}

const ADD_IMAGE_PARAM = 'add'
/** Active canvas (creative) of the project, so reloads and links reopen it. */
const CANVAS_PARAM = 'canvas'
/** Format for the project's first canvas, chosen on the Canvas home before uploading. */
const FORMAT_PARAM = 'format'

/** Base64 payload (no data-URL prefix) of a blob. */
function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => {
            const result = String(reader.result)
            resolve(result.slice(result.indexOf(',') + 1))
        }
        reader.onerror = () => reject(reader.error ?? new Error('Could not read the preview'))
        reader.readAsDataURL(blob)
    })
}

export function ProjectCanvasPage(props: ProjectCanvasPageProps) {
    // useSearchParams needs a Suspense boundary.
    return (
        <Suspense fallback={<CanvasLoading />}>
            <ProjectCanvasPageContent {...props} />
        </Suspense>
    )
}

function ProjectCanvasPageContent({ projectId }: ProjectCanvasPageProps) {
    const searchParams = useSearchParams()
    const {
        status,
        error,
        document,
        saveStatus,
        actions,
        history,
        images,
        addVersionImage,
        loadVersionImage,
        canvases,
        activeCanvasId,
        selectCanvas,
        duplicateCanvas,
        deleteCanvas,
    } = useProjectCanvas(projectId, {
        initialCanvasId: searchParams.get(CANVAS_PARAM),
        initialPresetId: searchParams.get(FORMAT_PARAM),
    })
    const { balance, refreshBalance } = useCreditBalance()
    const exporter = useCanvasExport({ projectId, onCharged: () => void refreshBalance() })
    const { openInsufficient } = exporter
    const [removing, setRemoving] = useState(false)
    const pending: CanvasPendingAction = exporter.pending ?? (removing ? 'remove-background' : null)
    const activeName = canvases.find((canvas) => canvas.id === activeCanvasId)?.name ?? null

    useAddImageFromSearchParams(status === 'ready', addVersionImage)
    useSyncCanvasParam(activeCanvasId)
    useDropParamWhenReady(FORMAT_PARAM, status === 'ready')

    const resolveImageSrc = useCallback(
        (element: CanvasImageElement) =>
            element.source.kind === 'project-version'
                ? projectVersionImageUrl(projectId, element.source.versionId)
                : element.src,
        [projectId],
    )

    const removeBackground = async (element: CanvasImageElement) => {
        if (element.source.kind !== 'project-version') {
            toast.error('Background removal works only on project images')
            return
        }
        setRemoving(true)
        try {
            const { version } = await removeCanvasImageBackground(projectId, element.source.versionId)
            actions.updateElement(element.id, {
                src: version.imageUrl,
                source: { kind: 'project-version', versionId: version.id },
            })
            void refreshBalance()
            toast.success('Background removed')
        } catch (removeError) {
            if (apiErrorStatus(removeError) === 503) {
                toast.info("Background removal is coming soon — you weren't charged")
            } else if (isInsufficientCredits(removeError)) {
                openInsufficient()
            } else {
                toast.error(apiErrorMessage(removeError) ?? 'Background removal failed')
            }
        } finally {
            setRemoving(false)
        }
    }

    const generateRedesign = useCallback(
        async ({ document: source, preview, instruction, requestId }: CanvasRedesignRequest): Promise<CanvasRedesignOutcome> => {
            try {
                const { variants } = await redesignProjectCanvas(projectId, {
                    requestId,
                    document: source,
                    instruction: instruction || undefined,
                    preview: { mimeType: 'image/png', data: await blobToBase64(preview) },
                })
                void refreshBalance()
                return { ok: true, variants }
            } catch (redesignError) {
                const errorStatus = apiErrorStatus(redesignError)
                if (isInsufficientCredits(redesignError)) {
                    openInsufficient()
                    return { ok: false, retryable: false, message: null }
                }
                if (errorStatus === 409) {
                    return {
                        ok: false,
                        retryable: true,
                        message: 'Your redesign is still being generated. Try again in a moment.',
                    }
                }
                // No response or an unexpected server error: the outcome is unknown, so the same
                // request id may be resent — the server never charges twice for it.
                if (errorStatus === undefined || (errorStatus >= 500 && errorStatus !== 502)) {
                    return {
                        ok: false,
                        retryable: true,
                        message: 'Connection problem while generating. Try again — you will not be charged twice.',
                    }
                }
                return {
                    ok: false,
                    retryable: false,
                    message: apiErrorMessage(redesignError) ?? 'AI redesign failed. You were not charged.',
                }
            }
        },
        [projectId, refreshBalance, openInsufficient],
    )


    if (status === 'loading') return <CanvasLoading />

    if (status === 'error' || !document) {
        return (
            <div
                className="flex min-h-0 flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground"
                role="alert"
                data-testid="canvas-error"
            >
                {error ?? 'Could not load the canvas'}
            </div>
        )
    }

    const services: CanvasWorkspaceServices = {
        balance,
        hdExportCost: CANVAS_HD_EXPORT_COST_CREDITS,
        removeBackgroundCost: CANVAS_REMOVE_BACKGROUND_COST_CREDITS,
        redesignCost: CANVAS_AI_REDESIGN_COST_CREDITS,
        redesignVariantCount: CANVAS_AI_REDESIGN_VARIANT_COUNT,
        hdPixelRatio: CANVAS_HD_EXPORT_PIXEL_RATIO,
        pending,
        exportStandard: (renderer) => exporter.exportStandard(renderer, activeName),
        exportHd: (renderer) => exporter.exportHd(renderer, activeName),
        removeBackground,
        generateRedesign,
        projectImages: images.map((image) => ({
            versionId: image.versionId,
            url: image.url,
            previewUrl: projectVersionImageUrl(projectId, image.versionId),
        })),
        loadProjectImage: loadVersionImage,
    }

    const canvasSet: CanvasSetControls = {
        canvases,
        activeCanvasId,
        select: selectCanvas,
        async duplicate() {
            try {
                await duplicateCanvas()
            } catch (duplicateError) {
                throw new Error(apiErrorMessage(duplicateError) ?? 'Could not duplicate the canvas')
            }
        },
        async remove(canvasId) {
            try {
                await deleteCanvas(canvasId)
            } catch (deleteError) {
                throw new Error(apiErrorMessage(deleteError) ?? 'Could not delete the canvas')
            }
        },
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            {/* Remount per canvas: selection, panels and pending AI results belong to one canvas. */}
            <CanvasWorkspace
                key={activeCanvasId}
                document={document}
                actions={actions}
                history={history}
                saveStatus={saveStatus}
                services={services}
                canvasSet={canvasSet}
                resolveImageSrc={resolveImageSrc}
                className="min-h-0 flex-1"
            />
            {exporter.insufficientOpen && <InsufficientCreditsModal onClose={exporter.closeInsufficient} />}
        </div>
    )
}

/** Removes a one-shot search param once it has been used, so reloads don't reapply it. */
function useDropParamWhenReady(name: string, ready: boolean) {
    const searchParams = useSearchParams()
    const router = useRouter()
    const pathname = usePathname()
    const present = searchParams.has(name)

    useEffect(() => {
        if (!ready || !present) return
        const next = new URLSearchParams(searchParams.toString())
        next.delete(name)
        const query = next.toString()
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
    }, [name, ready, present, searchParams, router, pathname])
}

/** Mirrors the active canvas into `?canvas=<id>` (replace, no history entry per switch). */
function useSyncCanvasParam(activeCanvasId: string | null) {
    const searchParams = useSearchParams()
    const router = useRouter()
    const pathname = usePathname()
    const current = searchParams.get(CANVAS_PARAM)

    useEffect(() => {
        if (!activeCanvasId || current === activeCanvasId) return
        const next = new URLSearchParams(searchParams.toString())
        next.set(CANVAS_PARAM, activeCanvasId)
        router.replace(`${pathname}?${next.toString()}`, { scroll: false })
    }, [activeCanvasId, current, searchParams, router, pathname])
}

/** Adds the image from `?add=<versionId>` once the canvas is ready, then drops the param. */
function useAddImageFromSearchParams(
    ready: boolean,
    addVersionImage: (versionId: string) => Promise<string | null>,
) {
    const searchParams = useSearchParams()
    const router = useRouter()
    const pathname = usePathname()
    /** Version id already handled for the current `?add` value (guards effect re-runs). */
    const handledRef = useRef<string | null>(null)
    const versionId = searchParams.get(ADD_IMAGE_PARAM)

    useEffect(() => {
        if (!versionId) {
            handledRef.current = null
            return
        }
        if (!ready || handledRef.current === versionId) return
        handledRef.current = versionId

        const run = async () => {
            const id = await addVersionImage(versionId)
            if (!id) toast.error("Couldn't add that image to the canvas")

            const next = new URLSearchParams(searchParams.toString())
            next.delete(ADD_IMAGE_PARAM)
            const query = next.toString()
            router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
        }
        void run()
    }, [ready, versionId, addVersionImage, searchParams, router, pathname])
}

function CanvasLoading() {
    return (
        <div className="flex min-h-0 flex-1 items-center justify-center text-muted-foreground">
            <Loader2 className="size-5 animate-spin" aria-hidden />
            <span className="sr-only">Loading canvas</span>
        </div>
    )
}
