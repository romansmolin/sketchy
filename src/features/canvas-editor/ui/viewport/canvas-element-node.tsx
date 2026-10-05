'use client'

import type { CanvasElement, CanvasImageElement } from '@/entities/canvas'
import { CanvasImageNode } from './canvas-image-node'
import type { CanvasNodeHandlers } from './canvas-node.types'
import { CanvasTextNode } from './canvas-text-node'

type CanvasElementNodeProps = CanvasNodeHandlers & {
    element: CanvasElement
    fontsReady: boolean
    /** The element is an image in reposition (pan-inside-frame) mode. */
    repositioning?: boolean
    resolveImageSrc?: (element: CanvasImageElement) => string
}

export function CanvasElementNode({ element, fontsReady, repositioning, resolveImageSrc, ...handlers }: CanvasElementNodeProps) {
    switch (element.type) {
        case 'image':
            return (
                <CanvasImageNode
                    element={element}
                    src={resolveImageSrc?.(element) ?? element.src}
                    repositioning={repositioning}
                    onSelect={handlers.onSelect}
                    onChangeElement={handlers.onChangeElement}
                    onDragEnd={handlers.onDragEnd}
                    onTransformEnd={handlers.onTransformEnd}
                    onImageStatus={handlers.onImageStatus}
                />
            )
        case 'text':
            return (
                <CanvasTextNode
                    element={element}
                    fontsReady={fontsReady}
                    onSelect={handlers.onSelect}
                    onDragEnd={handlers.onDragEnd}
                    onTransformEnd={handlers.onTransformEnd}
                    onSyncTextHeight={handlers.onSyncTextHeight}
                />
            )
        default: {
            const unreachable: never = element
            void unreachable
            return null
        }
    }
}
