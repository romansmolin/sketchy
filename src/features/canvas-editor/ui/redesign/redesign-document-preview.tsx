'use client'

import type { CSSProperties } from 'react'
import type { CanvasDocument, CanvasImageElement } from '@/entities/canvas'
import { cn } from '@/shared/lib/css/utils'
import type { CanvasRendererApi } from '../../model/contracts'
import { CanvasViewport } from '../viewport/canvas-viewport'

interface RedesignDocumentPreviewProps {
    document: CanvasDocument
    resolveImageSrc?: (element: CanvasImageElement) => string
    /** Space around the artboard, in px. */
    padding?: number
    /** The preview's renderer; `exportPng` renders at artboard resolution whatever the preview size. */
    onRendererReady?: (api: CanvasRendererApi | null) => void
    className?: string
    style?: CSSProperties
}

const noop = () => {}

/** Artboard aspect ratio for a preview box, so the stage fits without letterboxing. */
export function artboardAspect(document: CanvasDocument): CSSProperties {
    return { aspectRatio: `${document.width} / ${document.height}` }
}

/** Read-only render of a document through the editor's own Konva renderer. */
export function RedesignDocumentPreview({
    document,
    resolveImageSrc,
    padding = 8,
    onRendererReady,
    className,
    style,
}: RedesignDocumentPreviewProps) {
    return (
        <div className={cn('pointer-events-none overflow-hidden', className)} style={style}>
            <CanvasViewport
                document={document}
                selectedId={null}
                onSelect={noop}
                onChangeElement={noop}
                onDeleteElement={noop}
                onSyncTextHeight={noop}
                readOnly
                viewPadding={padding}
                resolveImageSrc={resolveImageSrc}
                onRendererReady={onRendererReady}
            />
        </div>
    )
}
