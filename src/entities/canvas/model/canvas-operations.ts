import {
    CANVAS_CROP_MAX_ZOOM,
    CANVAS_MAX_ELEMENT_SIDE,
    CANVAS_MAX_NATURAL_SIDE,
    CANVAS_TEXT_STYLE_LIMITS,
} from './canvas-document.schema'
import type {
    CanvasBackground,
    CanvasDocument,
    CanvasElement,
    CanvasElementPatch,
    CanvasImageSource,
    CanvasReorderDirection,
} from './types'

const MIN_ELEMENT_SIDE = 1
const DUPLICATE_OFFSET = 24
const MAX_TEXT_LENGTH = 2000
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

type Normalizer = (value: unknown) => unknown

const INVALID = Symbol('invalid')
/** Normalizer result for `null` on a clearable field: the key is removed from the element. */
const REMOVE = Symbol('remove')

function finite(transform: (value: number) => number = (value) => value): Normalizer {
    return (value) => (typeof value === 'number' && Number.isFinite(value) ? transform(value) : INVALID)
}

function oneOf(...allowed: readonly unknown[]): Normalizer {
    return (value) => (allowed.includes(value) ? value : INVALID)
}

function isHttpsUrl(value: unknown): value is string {
    if (typeof value !== 'string' || value.length > 2048) return false
    try {
        return new URL(value).protocol === 'https:'
    } catch {
        return false
    }
}

function isImageSource(value: unknown): value is CanvasImageSource {
    if (typeof value !== 'object' || value === null) return false
    const source = value as Record<string, unknown>
    if (source.kind === 'project-version') return typeof source.versionId === 'string' && source.versionId !== ''
    if (source.kind === 'upload') return typeof source.assetKey === 'string' && source.assetKey !== ''
    return false
}

const isHexColor = (value: unknown): value is string => typeof value === 'string' && HEX_COLOR.test(value)

const finiteIn = (value: unknown, min: number, max: number): number | typeof INVALID =>
    typeof value === 'number' && Number.isFinite(value) ? clamp(value, min, max) : INVALID

/**
 * Normalizer for an optional object field: `null` removes it; otherwise every property must
 * normalize, or the whole value is ignored.
 */
function clearableObject(fields: Record<string, (value: unknown) => unknown>): Normalizer {
    return (value) => {
        if (value === null) return REMOVE
        if (typeof value !== 'object' || Array.isArray(value)) return INVALID
        const input = value as Record<string, unknown>
        const result: Record<string, unknown> = {}
        for (const [key, normalize] of Object.entries(fields)) {
            const normalized = normalize(input[key])
            if (normalized === INVALID) return INVALID
            result[key] = normalized
        }
        return result
    }
}

const color = (value: unknown) => (isHexColor(value) ? value : INVALID)
const unit = (value: unknown) => finiteIn(value, 0, 1)

const BASE_KEYS: Record<string, Normalizer> = {
    x: finite(),
    y: finite(),
    width: finite((value) => clamp(value, MIN_ELEMENT_SIDE, CANVAS_MAX_ELEMENT_SIDE)),
    height: finite((value) => clamp(value, MIN_ELEMENT_SIDE, CANVAS_MAX_ELEMENT_SIDE)),
    rotation: finite(),
    opacity: finite((value) => clamp(value, 0, 1)),
    locked: (value) => (typeof value === 'boolean' ? value : INVALID),
}

const IMAGE_KEYS: Record<string, Normalizer> = {
    ...BASE_KEYS,
    src: (value) => (isHttpsUrl(value) ? value : INVALID),
    source: (value) => (isImageSource(value) ? { ...value } : INVALID),
    naturalWidth: finite((value) => (value > 0 ? Math.min(value, CANVAS_MAX_NATURAL_SIDE) : Number.NaN)),
    naturalHeight: finite((value) => (value > 0 ? Math.min(value, CANVAS_MAX_NATURAL_SIDE) : Number.NaN)),
    crop: clearableObject({
        focusX: unit,
        focusY: unit,
        zoom: (value) => finiteIn(value, 1, CANVAS_CROP_MAX_ZOOM),
    }),
}

const { strokeWidth, shadowBlur, shadowOffset, backgroundPadding, backgroundRadius } = CANVAS_TEXT_STYLE_LIMITS

const TEXT_KEYS: Record<string, Normalizer> = {
    ...BASE_KEYS,
    text: (value) => (typeof value === 'string' ? value.slice(0, MAX_TEXT_LENGTH) : INVALID),
    fontFamily: oneOf('sans', 'serif', 'mono', 'display'),
    fontSize: finite((value) => clamp(value, 1, 1000)),
    fontWeight: oneOf(400, 700),
    align: oneOf('left', 'center', 'right'),
    fill: (value) => (typeof value === 'string' && HEX_COLOR.test(value) ? value : INVALID),
    lineHeight: finite((value) => clamp(value, 0.5, 5)),
    textTransform: oneOf('none', 'uppercase'),
    stroke: clearableObject({ color, width: (value) => finiteIn(value, 0, strokeWidth) }),
    shadow: clearableObject({
        color,
        blur: (value) => finiteIn(value, 0, shadowBlur),
        offsetX: (value) => finiteIn(value, -shadowOffset, shadowOffset),
        offsetY: (value) => finiteIn(value, -shadowOffset, shadowOffset),
        opacity: unit,
    }),
    background: clearableObject({
        color,
        opacity: unit,
        padding: (value) => finiteIn(value, 0, backgroundPadding),
        radius: (value) => finiteIn(value, 0, backgroundRadius),
    }),
}

function isSameValue(a: unknown, b: unknown): boolean {
    if (a === b) return true
    // Object-valued fields (source, crop, text styles) are flat records of primitives, and
    // normalizers emit keys in a fixed order, so a JSON comparison is exact.
    if (typeof a === 'object' && a !== null && typeof b === 'object' && b !== null) {
        return JSON.stringify(a) === JSON.stringify(b)
    }
    return false
}

export function findCanvasElement(doc: CanvasDocument, id: string): CanvasElement | undefined {
    return doc.elements.find((element) => element.id === id)
}

/**
 * Applies a patch immutably. Only keys valid for the element's type are applied; invalid or
 * non-finite values are ignored and numbers are clamped to the schema's range.
 * Returns `doc` unchanged (same reference) when the element is missing or nothing changes.
 */
export function updateCanvasElement(doc: CanvasDocument, id: string, patch: CanvasElementPatch): CanvasDocument {
    const index = doc.elements.findIndex((element) => element.id === id)
    if (index === -1) return doc

    const current = doc.elements[index]
    const allowed = current.type === 'image' ? IMAGE_KEYS : TEXT_KEYS
    const currentRecord = current as unknown as Record<string, unknown>
    const changes: Record<string, unknown> = {}
    const removals: string[] = []

    for (const [key, raw] of Object.entries(patch)) {
        const normalize = allowed[key]
        if (!normalize || raw === undefined) continue
        const value = normalize(raw)
        if (value === INVALID || (typeof value === 'number' && Number.isNaN(value))) continue
        if (value === REMOVE) {
            if (key in currentRecord) removals.push(key)
            continue
        }
        if (!isSameValue(value, currentRecord[key])) {
            changes[key] = value
        }
    }

    if (Object.keys(changes).length === 0 && removals.length === 0) return doc

    const next: Record<string, unknown> = { ...current, ...changes }
    for (const key of removals) delete next[key]
    const elements = doc.elements.slice()
    elements[index] = next as unknown as CanvasElement
    return { ...doc, elements }
}

/** Returns `doc` unchanged (same reference) when the element is missing. */
export function removeCanvasElement(doc: CanvasDocument, id: string): CanvasDocument {
    const index = doc.elements.findIndex((element) => element.id === id)
    if (index === -1) return doc
    return { ...doc, elements: doc.elements.filter((_, i) => i !== index) }
}

/**
 * Inserts a copy (offset by +24/+24) directly above the source. Same reference when the source is
 * missing or `newId` is already taken.
 */
export function duplicateCanvasElement(doc: CanvasDocument, id: string, newId: string): CanvasDocument {
    const index = doc.elements.findIndex((element) => element.id === id)
    if (index === -1 || findCanvasElement(doc, newId)) return doc

    const source = doc.elements[index]
    // Deep copy: nested objects (source, crop, text styles) must never be shared between elements.
    // A copy never fills the template slot of its source.
    const { slot: _slot, ...cloned } = structuredClone(source)
    const copy = { ...cloned, id: newId } as CanvasElement
    copy.x = source.x + DUPLICATE_OFFSET
    copy.y = source.y + DUPLICATE_OFFSET

    const elements = doc.elements.slice()
    elements.splice(index + 1, 0, copy)
    return { ...doc, elements }
}

/** Moves an element in z-order (last = top). Same reference when missing or already at the bound. */
export function reorderCanvasElement(
    doc: CanvasDocument,
    id: string,
    direction: CanvasReorderDirection
): CanvasDocument {
    const index = doc.elements.findIndex((element) => element.id === id)
    if (index === -1) return doc

    const last = doc.elements.length - 1
    const target =
        direction === 'forward'
            ? index + 1
            : direction === 'backward'
              ? index - 1
              : direction === 'front'
                ? last
                : 0
    if (target === index || target < 0 || target > last) return doc

    const elements = doc.elements.slice()
    const [element] = elements.splice(index, 1)
    elements.splice(target, 0, element)
    return { ...doc, elements }
}

/** Same reference when unchanged or when a solid color is not `#rrggbb`. */
export function setCanvasBackground(doc: CanvasDocument, background: CanvasBackground): CanvasDocument {
    if (background.type === 'solid') {
        if (!HEX_COLOR.test(background.color)) return doc
        if (doc.background.type === 'solid' && doc.background.color === background.color) return doc
        return { ...doc, background: { type: 'solid', color: background.color } }
    }
    if (doc.background.type === 'transparent') return doc
    return { ...doc, background: { type: 'transparent' } }
}
