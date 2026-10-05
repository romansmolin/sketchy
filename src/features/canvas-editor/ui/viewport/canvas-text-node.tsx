'use client'

import type Konva from 'konva'
import type { KonvaEventObject } from 'konva/lib/Node'
import { useEffect, useRef } from 'react'
import { Text as KonvaText, Rect } from 'react-konva'
import type { CanvasTextElement } from '@/entities/canvas'
import { MIN_ELEMENT_SIZE } from '../../model/normalize-transform'
import { CANVAS_FONT_FALLBACKS, resolveCanvasFont, toKonvaFontStyle } from '../../model/resolve-canvas-font'
import { getTextRenderConfig } from '../../model/text-render-config'
import type { CanvasNodeHandlers } from './canvas-node.types'

/** Height drift (artboard px) tolerated before the measured height is written back. */
const HEIGHT_TOLERANCE = 0.5

type CanvasTextNodeProps = Pick<
    CanvasNodeHandlers,
    'onSelect' | 'onDragEnd' | 'onTransformEnd' | 'onSyncTextHeight'
> & {
    element: CanvasTextElement
    /** Until web fonts are ready the fallback stack is used; switching re-measures the text. */
    fontsReady: boolean
}

/**
 * Konva `Text` with a fixed width and auto height. After each render the
 * measured height is written back to the document so geometry stays true.
 * Styles come from `getTextRenderConfig`; the optional plate is a sibling `Rect`
 * drawn just below the text and kept aligned with it while dragging/resizing.
 */
export function CanvasTextNode({
    element,
    fontsReady,
    onSelect,
    onDragEnd,
    onTransformEnd,
    onSyncTextHeight,
}: CanvasTextNodeProps) {
    const nodeRef = useRef<Konva.Text>(null)
    const plateRef = useRef<Konva.Rect>(null)
    // `${measured}|${documentHeight}` of the last write-back, so a parent that
    // clamps or rejects the height can't cause an update loop.
    const lastReportRef = useRef<string | null>(null)
    const { id } = element

    const fontFamily = fontsReady ? resolveCanvasFont(element.fontFamily) : CANVAS_FONT_FALLBACKS[element.fontFamily]
    const fontStyle = toKonvaFontStyle(element.fontWeight)
    const { node: style, plate } = getTextRenderConfig(element)

    useEffect(() => {
        const node = nodeRef.current
        if (!node) return
        const measured = node.height()
        if (!Number.isFinite(measured) || Math.abs(measured - element.height) <= HEIGHT_TOLERANCE) return
        const key = `${measured}|${element.height}`
        if (lastReportRef.current === key) return
        lastReportRef.current = key
        onSyncTextHeight(id, measured)
    }, [
        id,
        element.height,
        element.width,
        style.text,
        element.fontSize,
        element.lineHeight,
        element.align,
        fontFamily,
        fontStyle,
        onSyncTextHeight,
    ])

    const select = () => onSelect(id)

    /** Keeps the plate on the text while Konva moves/resizes the text node directly. */
    const syncPlate = () => {
        const node = nodeRef.current
        const rect = plateRef.current
        if (!node || !rect || !plate) return
        rect.setAttrs({
            x: node.x(),
            y: node.y(),
            rotation: node.rotation(),
            width: node.width() + plate.extent,
            height: node.height() + plate.extent,
        })
    }

    // Reflow live while resizing: fold the horizontal scale into width so
    // glyphs never stretch. fontSize is untouched.
    const handleTransform = (event: KonvaEventObject<Event>) => {
        const node = event.target
        node.setAttrs({
            width: Math.max(MIN_ELEMENT_SIZE, node.width() * Math.abs(node.scaleX())),
            scaleX: 1,
            scaleY: 1,
        })
        syncPlate()
    }

    return (
        <>
            {plate ? (
                <Rect
                    ref={plateRef}
                    listening={false}
                    x={element.x}
                    y={element.y}
                    offsetX={plate.offset}
                    offsetY={plate.offset}
                    width={element.width + plate.extent}
                    height={element.height + plate.extent}
                    rotation={element.rotation}
                    cornerRadius={plate.cornerRadius}
                    fill={plate.fill}
                    opacity={plate.opacity}
                />
            ) : null}
            <KonvaText
                ref={nodeRef}
                id={id}
                {...style}
                x={element.x}
                y={element.y}
                width={element.width}
                rotation={element.rotation}
                opacity={element.opacity}
                fontFamily={fontFamily}
                fontSize={element.fontSize}
                fontStyle={fontStyle}
                align={element.align}
                lineHeight={element.lineHeight}
                wrap="word"
                draggable={!element.locked}
                onMouseDown={select}
                onTouchStart={select}
                onDragStart={select}
                onDragMove={syncPlate}
                onDragEnd={(event: KonvaEventObject<DragEvent>) => onDragEnd(id, event.target)}
                onTransform={handleTransform}
                onTransformEnd={(event: KonvaEventObject<Event>) => onTransformEnd(id, event.target)}
            />
        </>
    )
}
