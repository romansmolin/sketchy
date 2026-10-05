import type {
    AddImageInput,
    AddTextInput,
    CanvasDocument,
    CanvasElementPatch,
    CanvasFontFamily,
    CanvasImageContent,
    CanvasImageElement,
    CanvasImageFitMode,
    CanvasTextElement,
} from './types'

export const CANVAS_FONT_FAMILIES: ReadonlyArray<{ value: CanvasFontFamily; label: string }> = [
    { value: 'sans', label: 'Sans' },
    { value: 'serif', label: 'Serif' },
    { value: 'mono', label: 'Mono' },
    { value: 'display', label: 'Display' },
]

/** Style defaults for new text elements; `fontSize` depends on the artboard, see `defaultFontSize`. */
export const DEFAULT_TEXT_STYLE = {
    text: 'Add a headline',
    fontFamily: 'sans',
    fontWeight: 700,
    align: 'center',
    fill: '#111111',
    lineHeight: 1.2,
    opacity: 1,
} as const satisfies Partial<CanvasTextElement>

const MIN_DEFAULT_FONT_SIZE = 12
const MAX_DEFAULT_FONT_SIZE = 400
const TEXT_WIDTH_RATIO = 0.6
const IMAGE_FIT_RATIO = 0.8

export function defaultFontSize(doc: Pick<CanvasDocument, 'width'>): number {
    return Math.min(MAX_DEFAULT_FONT_SIZE, Math.max(MIN_DEFAULT_FONT_SIZE, Math.round(doc.width * 0.06)))
}

function definedEntries<T extends object>(input: T): Partial<T> {
    return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined)) as Partial<T>
}

export function createTextElement(input: AddTextInput & { id: string }, doc: CanvasDocument): CanvasTextElement {
    const { id, ...rest } = input
    const overrides = definedEntries(rest)
    const fontSize = overrides.fontSize ?? defaultFontSize(doc)
    const lineHeight = overrides.lineHeight ?? DEFAULT_TEXT_STYLE.lineHeight
    const width = overrides.width ?? Math.max(1, Math.round(doc.width * TEXT_WIDTH_RATIO))
    const height = overrides.height ?? Math.max(1, Math.round(fontSize * lineHeight))

    return {
        ...DEFAULT_TEXT_STYLE,
        rotation: 0,
        ...overrides,
        id,
        type: 'text',
        fontSize,
        lineHeight,
        width,
        height,
        x: overrides.x ?? (doc.width - width) / 2,
        y: overrides.y ?? (doc.height - height) / 2,
    }
}

export function createImageElement(
    input: AddImageInput & { id: string },
    doc: CanvasDocument
): CanvasImageElement {
    const { id, src, versionId, naturalWidth, naturalHeight } = input
    const scale = Math.min(
        (doc.width * IMAGE_FIT_RATIO) / naturalWidth,
        (doc.height * IMAGE_FIT_RATIO) / naturalHeight
    )
    const width = Math.max(1, Math.round(naturalWidth * scale))
    const height = Math.max(1, Math.round(naturalHeight * scale))

    return {
        id,
        type: 'image',
        x: (doc.width - width) / 2,
        y: (doc.height - height) / 2,
        width,
        height,
        rotation: 0,
        opacity: 1,
        src,
        source: { kind: 'project-version', versionId },
        naturalWidth,
        naturalHeight,
    }
}

/**
 * 'fit' = the whole image contained in the artboard (frame at natural aspect);
 * 'fill' = the frame becomes the artboard and the image covers it (cropped, never stretched).
 * Centered, unrotated; the crop is reset.
 */
export function getImageFitPatch(
    element: CanvasImageElement,
    doc: CanvasDocument,
    mode: CanvasImageFitMode
): CanvasElementPatch {
    if (mode === 'fill') {
        return { x: 0, y: 0, width: doc.width, height: doc.height, rotation: 0, crop: null }
    }
    const scale = Math.min(doc.width / element.naturalWidth, doc.height / element.naturalHeight)
    const width = Math.max(1, Math.round(element.naturalWidth * scale))
    const height = Math.max(1, Math.round(element.naturalHeight * scale))

    return {
        x: (doc.width - width) / 2,
        y: (doc.height - height) / 2,
        width,
        height,
        rotation: 0,
        crop: null,
    }
}

/** Swaps the bitmap but keeps the frame; the new image covers it from the center. */
export function getImageReplacePatch(image: CanvasImageContent): CanvasElementPatch {
    return {
        src: image.src,
        source: image.source,
        naturalWidth: image.naturalWidth,
        naturalHeight: image.naturalHeight,
        crop: null,
    }
}

/** Restores the natural aspect ratio and uncropped image, keeping the current width and visual center; clears rotation. */
export function getImageResetPatch(element: CanvasImageElement): CanvasElementPatch {
    // x/y is the rotation origin (top-left), so the visual center depends on rotation.
    const radians = (element.rotation * Math.PI) / 180
    const halfW = element.width / 2
    const halfH = element.height / 2
    const centerX = element.x + halfW * Math.cos(radians) - halfH * Math.sin(radians)
    const centerY = element.y + halfW * Math.sin(radians) + halfH * Math.cos(radians)

    const width = element.width
    const height = Math.max(1, Math.round((width * element.naturalHeight) / element.naturalWidth))

    return {
        x: centerX - width / 2,
        y: centerY - height / 2,
        width,
        height,
        rotation: 0,
        crop: null,
    }
}
