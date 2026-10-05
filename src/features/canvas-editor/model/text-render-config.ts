import { getDisplayText, type CanvasTextElement } from '@/entities/canvas'

/** Konva `Text` attributes derived from a text element's styles (besides font and geometry). */
export interface TextNodeStyle {
    text: string
    fill: string
    stroke: string | undefined
    strokeWidth: number
    /** Paint the fill over the stroke, so the outline only grows outwards. */
    fillAfterStrokeEnabled: boolean
    lineJoin: 'round'
    shadowEnabled: boolean
    shadowColor: string | undefined
    shadowBlur: number
    shadowOffsetX: number
    shadowOffsetY: number
    shadowOpacity: number
}

/**
 * Plate behind the text: a Konva `Rect` sharing the text's origin and rotation. `offset` moves
 * it up/left by the padding (offsets act before rotation, so it rotates with the text).
 */
export interface TextPlateStyle {
    offset: number
    /** Added to the text box width/height. */
    extent: number
    cornerRadius: number
    fill: string
    /** Element opacity × plate opacity. */
    opacity: number
}

export interface TextRenderConfig {
    node: TextNodeStyle
    plate: TextPlateStyle | null
}

/**
 * Pure mapping from the document model to render attributes. The editor and the PNG export use
 * the same stage, so this is the single definition of how text styles look.
 */
export function getTextRenderConfig(element: CanvasTextElement): TextRenderConfig {
    const { stroke, shadow, background } = element
    const hasStroke = !!stroke && stroke.width > 0

    return {
        node: {
            text: getDisplayText(element),
            fill: element.fill,
            stroke: hasStroke ? stroke.color : undefined,
            // `stroke.width` is the visible outline; half of a centered stroke is under the fill.
            strokeWidth: hasStroke ? stroke.width * 2 : 0,
            fillAfterStrokeEnabled: true,
            lineJoin: 'round',
            shadowEnabled: !!shadow,
            shadowColor: shadow?.color,
            shadowBlur: shadow?.blur ?? 0,
            shadowOffsetX: shadow?.offsetX ?? 0,
            shadowOffsetY: shadow?.offsetY ?? 0,
            shadowOpacity: shadow?.opacity ?? 0,
        },
        plate: background
            ? {
                  offset: background.padding,
                  extent: background.padding * 2,
                  cornerRadius: background.radius,
                  fill: background.color,
                  opacity: element.opacity * background.opacity,
              }
            : null,
    }
}
