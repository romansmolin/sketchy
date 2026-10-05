'use client'

import { useCallback, useState } from 'react'
import { toast } from 'sonner'
import { chargeCanvasHdExport } from '@/entities/canvas'
import { apiErrorMessage, apiErrorStatus } from '@/shared/api/client/api-error-message'
import { CANVAS_HD_EXPORT_PIXEL_RATIO } from '@/shared/config/canvas-pricing.config'
import { CanvasExportError } from './canvas-export-error'
import { canvasFileName } from './canvas-file-name'
import type { CanvasRendererApi } from './contracts'

const EXPORT_ERROR_MESSAGE: Record<CanvasExportError['reason'], string> = {
    tainted: "An image on the canvas can't be exported. Reload the page and try again.",
    'too-large': 'The canvas is too large to export at this size.',
    failed: 'Export failed. Please try again.',
}

export function isInsufficientCredits(error: unknown): boolean {
    return apiErrorStatus(error) === 400 && apiErrorMessage(error) === 'Insufficient credits'
}

function downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob)
    const anchor = window.document.createElement('a')
    anchor.href = url
    anchor.download = filename
    window.document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    // Revoke after the click has been handled so the download can start.
    setTimeout(() => URL.revokeObjectURL(url), 0)
}

function toastExportError(error: unknown): void {
    if (error instanceof CanvasExportError) {
        toast.error(EXPORT_ERROR_MESSAGE[error.reason])
        return
    }
    console.error('Canvas export failed:', error)
    toast.error(EXPORT_ERROR_MESSAGE.failed)
}

export interface UseCanvasExportOptions {
    projectId: string
    /** Called after a paid HD export was charged (e.g. refresh the balance). */
    onCharged?: () => void
}

export interface UseCanvasExportResult {
    pending: 'export-standard' | 'export-hd' | null
    exportStandard(renderer: CanvasRendererApi, name?: string | null): Promise<void>
    exportHd(renderer: CanvasRendererApi, name?: string | null): Promise<void>
    insufficientOpen: boolean
    openInsufficient(): void
    closeInsufficient(): void
}

/** PNG and paid HD export of any rendered canvas (editor viewport or preview). */
export function useCanvasExport({ projectId, onCharged }: UseCanvasExportOptions): UseCanvasExportResult {
    const [pending, setPending] = useState<UseCanvasExportResult['pending']>(null)
    const [insufficientOpen, setInsufficientOpen] = useState(false)
    // Stable, so callers can use them in memoized callbacks.
    const openInsufficient = useCallback(() => setInsufficientOpen(true), [])
    const closeInsufficient = useCallback(() => setInsufficientOpen(false), [])

    const exportStandard = async (renderer: CanvasRendererApi, name?: string | null) => {
        setPending('export-standard')
        try {
            downloadBlob(await renderer.exportPng({ pixelRatio: 1 }), canvasFileName(name))
        } catch (exportError) {
            toastExportError(exportError)
        } finally {
            setPending(null)
        }
    }

    const exportHd = async (renderer: CanvasRendererApi, name?: string | null) => {
        setPending('export-hd')
        try {
            // Render first so a failed render never charges.
            let blob: Blob
            try {
                blob = await renderer.exportPng({ pixelRatio: CANVAS_HD_EXPORT_PIXEL_RATIO })
            } catch (exportError) {
                toastExportError(exportError)
                return
            }
            // Client-trust gating: the HD PNG is rendered in the browser; the server only charges for it.
            try {
                await chargeCanvasHdExport(projectId)
            } catch (chargeError) {
                if (isInsufficientCredits(chargeError)) setInsufficientOpen(true)
                else toast.error(apiErrorMessage(chargeError) ?? 'HD export failed')
                return
            }
            downloadBlob(blob, canvasFileName(name, 'hd'))
            onCharged?.()
        } finally {
            setPending(null)
        }
    }

    return {
        pending,
        exportStandard,
        exportHd,
        insufficientOpen,
        openInsufficient,
        closeInsufficient,
    }
}
