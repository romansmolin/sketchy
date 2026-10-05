'use client'

import type Konva from 'konva'
import type { KonvaEventObject } from 'konva/lib/Node'
import { useEffect, useRef } from 'react'
import { Image as KonvaImage } from 'react-konva'
import {
    calculateImageCrop,
    panImageCrop,
    resolveImageCrop,
    type CanvasImageCrop,
    type CanvasImageElement,
} from '@/entities/canvas'
import { useLoadedImage } from '../../model/use-loaded-image'
import type { CanvasNodeHandlers } from './canvas-node.types'

// Konva paints on a canvas, so theme CSS variables can't be used here.
const LOADING_FILL = 'rgba(148, 163, 184, 0.25)'
const ERROR_FILL = 'rgba(148, 163, 184, 0.4)'
const ERROR_STROKE = 'rgba(100, 116, 139, 0.8)'

type CanvasImageNodeProps = Pick<
    CanvasNodeHandlers,
    'onSelect' | 'onDragEnd' | 'onTransformEnd' | 'onImageStatus' | 'onChangeElement'
> & {
    element: CanvasImageElement
    /** URL actually loaded (e.g. a same-origin proxy of `element.src`). */
    src: string
    /** Dragging pans the bitmap inside its frame instead of moving the frame. */
    repositioning?: boolean
}

/** Rotates an artboard-space delta into the element's local (unrotated) axes. */
function toLocalDelta(dx: number, dy: number, rotation: number) {
    const radians = (-rotation * Math.PI) / 180
    return {
        dx: dx * Math.cos(radians) - dy * Math.sin(radians),
        dy: dx * Math.sin(radians) + dy * Math.cos(radians),
    }
}

/**
 * One `Konva.Image` for every load state so the node identity (and therefore
 * the Transformer attachment) survives the loading → loaded switch. While
 * loading or on error the image is drawn as a filled placeholder rect.
 *
 * The bitmap always covers the frame through Konva's `crop` (see `calculateImageCrop`), so the
 * editor and the PNG export (same stage) never stretch it.
 */
export function CanvasImageNode({
    element,
    src,
    repositioning = false,
    onSelect,
    onDragEnd,
    onTransformEnd,
    onImageStatus,
    onChangeElement,
}: CanvasImageNodeProps) {
    const { image, status } = useLoadedImage(src)
    const { id } = element
    const panRef = useRef<{ x: number; y: number; crop: CanvasImageCrop } | null>(null)

    useEffect(() => {
        onImageStatus(id, status)
    }, [id, status, onImageStatus])

    useEffect(() => () => onImageStatus(id, null), [id, onImageStatus])

    // Crop in the loaded bitmap's own pixels (it may differ from the stored natural size).
    const bitmapSize = image
        ? { width: image.naturalWidth || element.naturalWidth, height: image.naturalHeight || element.naturalHeight }
        : null
    const cropFor = (frame: { width: number; height: number }, crop: CanvasImageCrop) =>
        bitmapSize ? calculateImageCrop(bitmapSize, frame, crop) : undefined

    const select = () => onSelect(id)

    const handleDragStart = (event: KonvaEventObject<DragEvent>) => {
        select()
        if (repositioning) {
            panRef.current = { x: event.target.x(), y: event.target.y(), crop: resolveImageCrop(element) }
        }
    }

    const handleDragMove = (event: KonvaEventObject<DragEvent>) => {
        const pan = panRef.current
        if (!repositioning || !pan) return
        const node = event.target as Konva.Image
        const local = toLocalDelta(node.x() - pan.x, node.y() - pan.y, element.rotation)
        // Keep the frame in place; move the bitmap inside it.
        node.position({ x: pan.x, y: pan.y })
        pan.crop = panImageCrop(element, local.dx, local.dy)
        node.crop(cropFor(element, pan.crop) ?? node.crop())
    }

    const handleDragEnd = (event: KonvaEventObject<DragEvent>) => {
        const pan = panRef.current
        panRef.current = null
        if (repositioning && pan) {
            event.target.position({ x: element.x, y: element.y })
            onChangeElement(id, { crop: pan.crop })
            return
        }
        onDragEnd(id, event.target)
    }

    // Live re-crop while a side anchor changes the frame's aspect (instead of a stretched preview).
    const handleTransform = (event: KonvaEventObject<Event>) => {
        const node = event.target as Konva.Image
        const width = node.width() * Math.abs(node.scaleX())
        const height = node.height() * Math.abs(node.scaleY())
        node.scale({ x: 1, y: 1 })
        node.size({ width, height })
        const crop = cropFor({ width, height }, resolveImageCrop(element))
        if (crop) node.crop(crop)
    }

    return (
        <KonvaImage
            id={id}
            image={image ?? undefined}
            crop={cropFor(element, resolveImageCrop(element))}
            x={element.x}
            y={element.y}
            width={element.width}
            height={element.height}
            rotation={element.rotation}
            opacity={element.opacity}
            fill={status === 'loaded' ? undefined : status === 'error' ? ERROR_FILL : LOADING_FILL}
            stroke={status === 'error' ? ERROR_STROKE : undefined}
            strokeWidth={status === 'error' ? 1 : 0}
            strokeScaleEnabled={false}
            draggable={!element.locked}
            onMouseDown={select}
            onTouchStart={select}
            onDragStart={handleDragStart}
            onDragMove={handleDragMove}
            onDragEnd={handleDragEnd}
            onTransform={handleTransform}
            onTransformEnd={(event: KonvaEventObject<Event>) => onTransformEnd(id, event.target)}
        />
    )
}
