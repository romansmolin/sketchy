'use client'

import { useEffect, useState } from 'react'

export type LoadedImageStatus = 'loading' | 'loaded' | 'error'

export type LoadedImage = {
    image: HTMLImageElement | null
    status: LoadedImageStatus
}

type LoadedImageState = LoadedImage & { src: string }

/**
 * Loads `src` into an `HTMLImageElement` for Konva. Tries CORS first (keeps the
 * canvas untainted for future export); if that fails, retries once without
 * `crossOrigin` so the image still renders when the bucket lacks CORS headers.
 */
export function useLoadedImage(src: string): LoadedImage {
    const [state, setState] = useState<LoadedImageState>({ src: '', image: null, status: 'loading' })

    useEffect(() => {
        if (!src) return

        const current: { image: HTMLImageElement | null; cancelled: boolean } = { image: null, cancelled: false }

        const load = (withCors: boolean) => {
            const image = new window.Image()
            current.image = image
            if (withCors) image.crossOrigin = 'anonymous'
            image.onload = () => {
                if (!current.cancelled) setState({ src, image, status: 'loaded' })
            }
            image.onerror = () => {
                if (current.cancelled) return
                if (withCors) {
                    load(false)
                    return
                }
                setState({ src, image: null, status: 'error' })
            }
            image.src = src
        }

        load(true)

        return () => {
            current.cancelled = true
            if (current.image) {
                current.image.onload = null
                current.image.onerror = null
            }
        }
    }, [src])

    if (!src) return { image: null, status: 'error' }
    // State belongs to a previous src until the new load settles.
    if (state.src !== src) return { image: null, status: 'loading' }
    return { image: state.image, status: state.status }
}
