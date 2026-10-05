'use client'

import { useEffect, useState } from 'react'
import { resolveCanvasFont } from './resolve-canvas-font'

/**
 * A web font declared with `@font-face` but not used by any DOM text is never downloaded, so
 * `fonts.ready` would resolve without it. Canvas-only families are requested explicitly.
 */
const CANVAS_ONLY_FAMILIES = ['display'] as const

/** `true` once `document.fonts.ready` has resolved (immediately where the API is missing). */
export function useFontsReady(): boolean {
    const [ready, setReady] = useState(false)

    useEffect(() => {
        let cancelled = false
        const fonts = typeof window !== 'undefined' ? window.document.fonts : undefined
        const requested = CANVAS_ONLY_FAMILIES.map((family) =>
            fonts?.load(`400 32px ${resolveCanvasFont(family)}`).catch(() => undefined)
        )
        Promise.all(requested)
            .then(() => fonts?.ready)
            .catch(() => undefined)
            .then(() => {
                if (!cancelled) setReady(true)
            })
        return () => {
            cancelled = true
        }
    }, [])

    return ready
}
