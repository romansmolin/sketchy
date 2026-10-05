import { CANVAS_MAX_ELEMENTS, canvasDocumentSchema } from '../canvas-document.schema'
import { scaleTextStyle } from '../text-style'
import type {
    CanvasBackground,
    CanvasDocument,
    CanvasElement,
    CanvasFontFamily,
    CanvasImageElement,
    CanvasTextAlign,
    CanvasTextElement,
} from '../types'

/**
 * Turns one untrusted AI redesign proposal into a valid `CanvasDocument`.
 *
 * Small issues are repaired (unknown font, out-of-range sizes, elements lost
 * off-canvas); anything structurally wrong rejects the whole variant. Assets
 * are never taken from the AI: image src/source always come from the source
 * document, matched by element id. `source` is never mutated.
 */

export type NormalizeRedesignResult =
    | { ok: true; document: CanvasDocument; title: string; description: string }
    | { ok: false; reason: string }

export interface NormalizeRedesignOptions {
    /** The user's instruction; when absent, numbers in the copy (prices, %, dates) must be preserved. */
    instruction: string | null
    /** 0-based position, used for the fallback title. */
    index: number
}

const FONT_FAMILIES: readonly CanvasFontFamily[] = ['sans', 'serif', 'mono', 'display']
const ALIGNS: readonly CanvasTextAlign[] = ['left', 'center', 'right']
const MIN_FONT_SIZE = 8
const MAX_FONT_SIZE = 1000
const MIN_LINE_HEIGHT = 0.8
const MAX_LINE_HEIGHT = 3
const DEFAULT_LINE_HEIGHT = 1.2
const MAX_TEXT_LENGTH = 2000
const MAX_TITLE_LENGTH = 60
const MAX_DESCRIPTION_LENGTH = 200
/** An image box covering at least this share of the artboard on both axes is treated as a background (cover). */
const BACKGROUND_COVERAGE = 0.9

class VariantRejected extends Error {}

const reject = (reason: string): never => {
    throw new VariantRejected(reason)
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function finite(value: unknown, field: string): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) reject(`${field} is not a finite number`)
    return value as number
}

function positive(value: unknown, field: string): number {
    const number = finite(value, field)
    if (number <= 0) reject(`${field} must be positive`)
    return number
}

function optionalFinite(value: unknown, fallback: number, field: string): number {
    return value === undefined || value === null ? fallback : finite(value, field)
}

function normalizeColor(value: unknown, field: string): string {
    if (typeof value !== 'string') return reject(`${field} is not a color`)
    const color = value.trim().toLowerCase()
    if (/^#[0-9a-f]{6}$/.test(color)) return color
    const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(color)
    if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`
    return reject(`${field} is not a #rrggbb color`)
}

function normalizeRotation(value: unknown): number {
    const rotation = optionalFinite(value, 0, 'rotation')
    return rotation % 360
}

function normalizeBackground(value: unknown, fallback: CanvasBackground): CanvasBackground {
    if (!isRecord(value)) return fallback
    if (value.type === 'transparent') return { type: 'transparent' }
    if (value.type === 'solid') return { type: 'solid', color: normalizeColor(value.color, 'background color') }
    return fallback
}

/** Moves a box that lies entirely outside the artboard back inside; partial bleed is kept. */
function keepOnCanvas(
    box: { x: number; y: number; width: number; height: number },
    canvas: { width: number; height: number }
) {
    const outside =
        box.x >= canvas.width || box.y >= canvas.height || box.x + box.width <= 0 || box.y + box.height <= 0
    if (!outside) return box
    return {
        ...box,
        x: clamp(box.x, 0, Math.max(0, canvas.width - box.width)),
        y: clamp(box.y, 0, Math.max(0, canvas.height - box.height)),
    }
}

/** Fits the source image's aspect ratio into the proposed box (contain, or cover for backgrounds). */
function fitImageBox(
    proposed: { x: number; y: number; width: number; height: number },
    aspectRatio: number,
    canvas: { width: number; height: number }
) {
    const cover =
        proposed.width >= canvas.width * BACKGROUND_COVERAGE && proposed.height >= canvas.height * BACKGROUND_COVERAGE
    const boxIsWider = proposed.width / proposed.height > aspectRatio
    const useHeight = cover ? !boxIsWider : boxIsWider
    const width = useHeight ? proposed.height * aspectRatio : proposed.width
    const height = useHeight ? proposed.height : proposed.width / aspectRatio
    return {
        x: proposed.x + (proposed.width - width) / 2,
        y: proposed.y + (proposed.height - height) / 2,
        width,
        height,
    }
}

function normalizeImage(
    raw: Record<string, unknown>,
    sourceImage: CanvasImageElement,
    canvas: { width: number; height: number }
): CanvasImageElement {
    // Locked elements must not move; the AI may only restyle unlocked ones.
    if (sourceImage.locked) return sourceImage

    const opacity = clamp(optionalFinite(raw.opacity, 1, 'opacity'), 0, 1)
    const proposed = {
        x: finite(raw.x, 'x'),
        y: finite(raw.y, 'y'),
        width: positive(raw.width, 'width'),
        height: positive(raw.height, 'height'),
    }
    const box = keepOnCanvas(fitImageBox(proposed, sourceImage.width / sourceImage.height, canvas), canvas)

    return {
        ...sourceImage,
        ...box,
        rotation: normalizeRotation(raw.rotation),
        opacity,
    }
}

function normalizeFontWeight(value: unknown): 400 | 700 {
    if (typeof value === 'number' && Number.isFinite(value)) return value >= 550 ? 700 : 400
    if (typeof value === 'string') return /bold|[6-9]00/i.test(value) ? 700 : 400
    return 400
}

/** Case and effects of the source text, scaled so they keep their proportion to the font size. */
function carriedTextEffects(
    sourceText: CanvasTextElement | null,
    fontSize: number
): Pick<CanvasTextElement, 'textTransform' | 'stroke' | 'shadow' | 'background'> {
    if (!sourceText) return {}
    const { textTransform, stroke, shadow, background } = sourceText
    const effects = scaleTextStyle({ stroke, shadow, background }, fontSize / sourceText.fontSize)
    return Object.fromEntries(
        Object.entries({ textTransform, ...effects }).filter(([, value]) => value !== undefined)
    )
}

function normalizeText(
    raw: Record<string, unknown>,
    id: string,
    sourceText: CanvasTextElement | null,
    canvas: { width: number; height: number }
): CanvasTextElement | null {
    if (typeof raw.text !== 'string') return reject(`text of ${id} is not a string`)
    const text = raw.text as string
    if (text.length > MAX_TEXT_LENGTH) reject(`text of ${id} is too long`)
    if (text.trim() === '') return null

    const fontSize = clamp(finite(raw.fontSize, 'fontSize'), MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, canvas.height))
    const lineHeight = clamp(
        optionalFinite(raw.lineHeight, DEFAULT_LINE_HEIGHT, 'lineHeight'),
        MIN_LINE_HEIGHT,
        MAX_LINE_HEIGHT
    )
    const fill = raw.fill === undefined ? (sourceText?.fill ?? '#111111') : normalizeColor(raw.fill, 'fill')
    const fontFamily = FONT_FAMILIES.includes(raw.fontFamily as CanvasFontFamily)
        ? (raw.fontFamily as CanvasFontFamily)
        : 'sans'
    const align = ALIGNS.includes(raw.align as CanvasTextAlign) ? (raw.align as CanvasTextAlign) : 'left'
    const width = positive(raw.width, 'width')
    // Height is re-measured by the renderer; only a sane starting value is needed.
    const rawHeight = raw.height
    const height =
        typeof rawHeight === 'number' && Number.isFinite(rawHeight) && rawHeight > 0 ? rawHeight : fontSize * lineHeight

    const style = {
        text,
        fontFamily,
        fontSize,
        fontWeight: normalizeFontWeight(raw.fontWeight),
        align,
        fill,
        lineHeight,
        opacity: clamp(optionalFinite(raw.opacity, 1, 'opacity'), 0, 1),
    }

    if (sourceText?.locked) {
        return { ...sourceText, ...style, opacity: sourceText.opacity }
    }

    const box = keepOnCanvas({ x: finite(raw.x, 'x'), y: finite(raw.y, 'y'), width, height }, canvas)
    return {
        id,
        type: 'text',
        ...box,
        rotation: normalizeRotation(raw.rotation),
        ...style,
        // The AI never sees or proposes effects; keep the source's, sized to the new font.
        ...carriedTextEffects(sourceText, fontSize),
        ...(sourceText?.slot ? { slot: sourceText.slot } : {}),
    }
}

const NUMBER_PATTERN = /\d+(?:[.,]\d+)*/g

function numberTokens(elements: readonly CanvasElement[]): string[] {
    return elements.flatMap((element) => (element.type === 'text' ? (element.text.match(NUMBER_PATTERN) ?? []) : []))
}

function trimText(value: unknown, max: number, fallback: string): string {
    if (typeof value !== 'string') return fallback
    const trimmed = value.trim().slice(0, max)
    return trimmed || fallback
}

function normalizeOrThrow(raw: unknown, source: CanvasDocument, options: NormalizeRedesignOptions) {
    if (!isRecord(raw)) return reject('variant is not an object')
    if (!Array.isArray(raw.elements)) return reject('elements is not an array')
    if (raw.elements.length > CANVAS_MAX_ELEMENTS) reject('too many elements')

    const canvas = { width: source.width, height: source.height }
    const sourceById = new Map(source.elements.map((element) => [element.id, element]))
    const seen = new Set<string>()
    const elements: CanvasElement[] = []

    for (const rawElement of raw.elements) {
        if (!isRecord(rawElement)) return reject('element is not an object')
        const { id, type } = rawElement
        if (typeof id !== 'string' || id.length === 0 || id.length > 100) return reject('invalid element id')
        if (seen.has(id)) reject(`duplicate element id ${id}`)
        seen.add(id)

        const sourceElement = sourceById.get(id) ?? null
        if (type === 'image') {
            if (sourceElement?.type !== 'image') reject(`image ${id} is not in the source design`)
            elements.push(normalizeImage(rawElement, sourceElement as CanvasImageElement, canvas))
        } else if (type === 'text') {
            if (sourceElement && sourceElement.type !== 'text') reject(`element ${id} changed type`)
            const text = normalizeText(rawElement, id, sourceElement as CanvasTextElement | null, canvas)
            if (text) elements.push(text)
        } else {
            reject(`unsupported element type ${String(type)}`)
        }
    }

    for (const element of source.elements) {
        if (element.type === 'image' && !seen.has(element.id)) reject(`image ${element.id} was dropped`)
    }

    if (!options.instruction?.trim()) {
        const kept = new Set(numberTokens(elements))
        const changed = numberTokens(source.elements).find((token) => !kept.has(token))
        if (changed) reject(`number "${changed}" in the copy was changed`)
    }

    const document: CanvasDocument = {
        version: source.version,
        width: source.width,
        height: source.height,
        background: normalizeBackground(raw.background, source.background),
        elements,
    }
    const parsed = canvasDocumentSchema.safeParse(document)
    if (!parsed.success) reject(parsed.error.issues[0]?.message ?? 'invalid document')

    return {
        document,
        title: trimText(raw.title, MAX_TITLE_LENGTH, `Variant ${options.index + 1}`),
        description: trimText(raw.description, MAX_DESCRIPTION_LENGTH, ''),
    }
}

export function normalizeRedesignVariant(
    raw: unknown,
    source: CanvasDocument,
    options: NormalizeRedesignOptions
): NormalizeRedesignResult {
    try {
        return { ok: true, ...normalizeOrThrow(raw, source, options) }
    } catch (error) {
        if (error instanceof VariantRejected) return { ok: false, reason: error.message }
        throw error
    }
}
