'use client'

import dynamic from 'next/dynamic'
import { cn } from '@/shared/lib/css/utils'
import type { CanvasViewportProps } from '../../model/contracts'

function CanvasViewportLoading() {
    return (
        <div className="absolute inset-0 flex items-center justify-center bg-muted text-sm text-muted-foreground">
            Loading canvas…
        </div>
    )
}

// Konva touches `window`/canvas APIs, so the stage only ever renders on the client.
const CanvasStage = dynamic(() => import('./canvas-stage').then((module) => module.CanvasStage), {
    ssr: false,
    loading: CanvasViewportLoading,
})

/** Controlled Konva renderer for a `CanvasDocument`. Selection is owned by the caller. */
export function CanvasViewport({ className, ...props }: CanvasViewportProps) {
    return (
        <div className={cn('relative h-full min-h-0 w-full', className)}>
            <CanvasStage {...props} />
        </div>
    )
}
