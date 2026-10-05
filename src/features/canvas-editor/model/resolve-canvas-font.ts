import type { CanvasFontFamily, CanvasFontWeight } from '@/entities/canvas'

/** Font stacks used while web fonts load, or when the CSS variable is missing. */
export const CANVAS_FONT_FALLBACKS: Record<CanvasFontFamily, string> = {
    sans: 'system-ui, sans-serif',
    serif: "Georgia, 'Times New Roman', serif",
    mono: 'ui-monospace, monospace',
    display: "Impact, 'Arial Narrow Bold', sans-serif",
}

const FONT_CSS_VARS: Partial<Record<CanvasFontFamily, string>> = {
    sans: '--font-geist-sans',
    mono: '--font-geist-mono',
    display: '--font-display',
}

export type ReadCssVar = (name: string) => string

/** Reads a CSS custom property from `document.body` (where next/font puts the Geist variables). */
export const readBodyCssVar: ReadCssVar = (name) => {
    if (typeof window === 'undefined' || !window.document.body) return ''
    return window.getComputedStyle(window.document.body).getPropertyValue(name)
}

/** Maps the semantic font key to a concrete CSS font-family list for Konva. */
export function resolveCanvasFont(family: CanvasFontFamily, readCssVar: ReadCssVar = readBodyCssVar): string {
    const fallback = CANVAS_FONT_FALLBACKS[family]
    const cssVar = FONT_CSS_VARS[family]
    if (!cssVar) return fallback
    const value = readCssVar(cssVar).trim()
    return value ? `${value}, ${fallback}` : fallback
}

/** Konva's `fontStyle` carries the weight. */
export function toKonvaFontStyle(weight: CanvasFontWeight): string {
    return weight === 700 ? 'bold' : 'normal'
}
