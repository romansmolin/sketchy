'use client'

import { useEffect, useRef, useState } from 'react'

export type ContainerSize = { width: number; height: number }

/**
 * Tracks an element's content size with `ResizeObserver`. Zero-sized
 * measurements (hidden tab, collapsed panel) are ignored so the last real size
 * is kept; `size` is `null` until the first non-zero measurement.
 */
export function useContainerSize<T extends HTMLElement>() {
    const ref = useRef<T>(null)
    const [size, setSize] = useState<ContainerSize | null>(null)

    useEffect(() => {
        const element = ref.current
        if (!element) return

        const observer = new ResizeObserver((entries) => {
            const rect = entries[0]?.contentRect
            if (!rect) return
            const width = Math.floor(rect.width)
            const height = Math.floor(rect.height)
            if (width <= 0 || height <= 0) return
            setSize((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }))
        })

        observer.observe(element)
        return () => observer.disconnect()
    }, [])

    return { ref, size }
}
