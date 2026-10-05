import type { CanvasBackground, CanvasDocument } from './types'

export const DEFAULT_CANVAS_BACKGROUND: CanvasBackground = { type: 'solid', color: '#ffffff' }
export const DEFAULT_CANVAS_MAX_SIDE = 2048
export const EMPTY_CANVAS_SIZE = 1080

export interface CreateCanvasDocumentFromImageInput {
    src: string
    versionId: string
    naturalWidth: number
    naturalHeight: number
    maxSide?: number
    background?: CanvasBackground
    createId?: () => string
}

function isPositiveFinite(value: number): boolean {
    return Number.isFinite(value) && value > 0
}

export function createCanvasDocumentFromImage({
    src,
    versionId,
    naturalWidth,
    naturalHeight,
    maxSide = DEFAULT_CANVAS_MAX_SIDE,
    background = DEFAULT_CANVAS_BACKGROUND,
    createId = () => crypto.randomUUID(),
}: CreateCanvasDocumentFromImageInput): CanvasDocument {
    if (!isPositiveFinite(naturalWidth) || !isPositiveFinite(naturalHeight)) {
        throw new Error(
            `Invalid image size ${naturalWidth}x${naturalHeight}: width and height must be positive finite numbers`
        )
    }
    if (!isPositiveFinite(maxSide)) {
        throw new Error(`Invalid maxSide ${maxSide}: must be a positive finite number`)
    }

    const scale = Math.min(1, maxSide / Math.max(naturalWidth, naturalHeight))
    const width = Math.max(1, Math.round(naturalWidth * scale))
    const height = Math.max(1, Math.round(naturalHeight * scale))

    return {
        version: 1,
        width,
        height,
        background: { ...background },
        elements: [
            {
                id: createId(),
                type: 'image',
                x: 0,
                y: 0,
                width,
                height,
                rotation: 0,
                opacity: 1,
                src,
                source: { kind: 'project-version', versionId },
                naturalWidth,
                naturalHeight,
            },
        ],
    }
}

export function createEmptyCanvasDocument(): CanvasDocument {
    return {
        version: 1,
        width: EMPTY_CANVAS_SIZE,
        height: EMPTY_CANVAS_SIZE,
        background: { ...DEFAULT_CANVAS_BACKGROUND },
        elements: [],
    }
}
