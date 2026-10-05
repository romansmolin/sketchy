import { CANVAS_TEXT_STYLE_LIMITS } from './canvas-document.schema'
import type { CanvasTextElement } from './types'

type ScalableTextStyle = Pick<CanvasTextElement, 'stroke' | 'shadow' | 'background'>

const round2 = (value: number) => Math.round(value * 100) / 100
const scaled = (value: number, factor: number, max: number) => Math.min(max, round2(value * factor))

/**
 * Scales the pixel-sized text styles (stroke width, shadow blur/offset, plate padding/radius) by
 * `factor`, so they keep their proportion to a scaled `fontSize`. Absent styles stay absent.
 */
export function scaleTextStyle<T extends ScalableTextStyle>(style: T, factor: number): T {
    const { strokeWidth, shadowBlur, shadowOffset, backgroundPadding, backgroundRadius } = CANVAS_TEXT_STYLE_LIMITS
    const next = { ...style }
    if (style.stroke) {
        next.stroke = { ...style.stroke, width: scaled(style.stroke.width, factor, strokeWidth) }
    }
    if (style.shadow) {
        const clampOffset = (value: number) => Math.max(-shadowOffset, scaled(value, factor, shadowOffset))
        next.shadow = {
            ...style.shadow,
            blur: scaled(style.shadow.blur, factor, shadowBlur),
            offsetX: clampOffset(style.shadow.offsetX),
            offsetY: clampOffset(style.shadow.offsetY),
        }
    }
    if (style.background) {
        next.background = {
            ...style.background,
            padding: scaled(style.background.padding, factor, backgroundPadding),
            radius: scaled(style.background.radius, factor, backgroundRadius),
        }
    }
    return next
}

/** Text as it is drawn (the stored `text` keeps the user's casing). */
export function getDisplayText(element: Pick<CanvasTextElement, 'text' | 'textTransform'>): string {
    return element.textTransform === 'uppercase' ? element.text.toUpperCase() : element.text
}
