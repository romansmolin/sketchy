'use client'

import { useCallback, useRef, useState } from 'react'
import { CANVAS_PRESETS } from '@/entities/canvas'
import type { CanvasRendererApi } from '@/features/canvas-editor'
import type { CreativeSeriesCanvas, CreativeSeriesOutcome, CreativeSeriesRequest } from './formats-contracts'
import type { ToolProjectImage } from '../ui/photo-controls'

const DEFAULT_PRESET_IDS = ['instagram-post', 'instagram-story', 'linkedin-post', 'x-post']

type Phase = { name: 'form' } | { name: 'generating' } | { name: 'results'; canvases: CreativeSeriesCanvas[] }

export interface UseSocialFormatsOptions {
    images: ToolProjectImage[]
    generate: (request: CreativeSeriesRequest) => Promise<CreativeSeriesOutcome>
}

/** Social formats form + run state (idempotent paid request, result renderers). */
export function useSocialFormats({ images, generate }: UseSocialFormatsOptions) {
    const [sourceVersionId, setSourceVersionId] = useState<string | null>(null)
    const [presetIds, setPresetIds] = useState<string[]>(DEFAULT_PRESET_IDS)
    const [templateId, setTemplateId] = useState('')
    const [headline, setHeadline] = useState('')
    const [phase, setPhase] = useState<Phase>({ name: 'form' })
    const [error, setError] = useState<string | null>(null)
    /** Kept after a retryable failure so the retry can never charge twice. */
    const requestIdRef = useRef<string | null>(null)
    const [renderers, setRenderers] = useState<Record<string, CanvasRendererApi>>({})
    const rendererCallbacks = useRef(new Map<string, (api: CanvasRendererApi | null) => void>())

    const rendererCallback = useCallback((canvasId: string) => {
        let callback = rendererCallbacks.current.get(canvasId)
        if (!callback) {
            callback = (api) =>
                setRenderers((current) => {
                    const next = { ...current }
                    if (api) next[canvasId] = api
                    else delete next[canvasId]
                    return next
                })
            rendererCallbacks.current.set(canvasId, callback)
        }
        return callback
    }, [])

    /** A different request is a new paid attempt: never reuse the previous idempotency key for it. */
    const changeRequest =
        <T,>(set: (value: T) => void) =>
        (value: T) => {
            requestIdRef.current = null
            set(value)
        }

    const source = sourceVersionId ?? images.at(-1)?.versionId ?? null

    const run = async () => {
        if (!source || presetIds.length === 0) return
        requestIdRef.current ??= crypto.randomUUID()
        setError(null)
        setPhase({ name: 'generating' })
        const outcome = await generate({
            requestId: requestIdRef.current,
            sourceVersionId: source,
            // Keep the catalog order, whatever order they were ticked in.
            presetIds: CANVAS_PRESETS.filter((preset) => presetIds.includes(preset.id)).map((preset) => preset.id),
            templateId: templateId || null,
            headline: templateId ? headline : '',
        })
        if (outcome.ok) {
            requestIdRef.current = null
            setPhase({ name: 'results', canvases: outcome.canvases })
            return
        }
        if (!outcome.retryable) requestIdRef.current = null
        setError(outcome.message)
        setPhase({ name: 'form' })
    }

    return {
        source,
        presetIds,
        templateId,
        headline,
        phase,
        error,
        renderers,
        canGenerate: source !== null && presetIds.length > 0 && phase.name !== 'generating',
        chooseSource: changeRequest(setSourceVersionId),
        togglePreset: changeRequest((id: string) =>
            setPresetIds((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]))
        ),
        chooseTemplate: changeRequest(setTemplateId),
        changeHeadline: changeRequest(setHeadline),
        rendererCallback,
        run,
        reset: () => setPhase({ name: 'form' }),
    }
}

export type SocialFormatsState = ReturnType<typeof useSocialFormats>
