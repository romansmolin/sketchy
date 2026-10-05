import type { CanvasElementType } from '@/entities/canvas'

export type ElementTransformerConfig = {
    keepRatio: boolean
    rotateEnabled: boolean
    enabledAnchors: string[]
}

const ALL_ANCHORS = [
    'top-left',
    'top-center',
    'top-right',
    'middle-right',
    'middle-left',
    'bottom-left',
    'bottom-center',
    'bottom-right',
]

/** Per-element-type Transformer behaviour. Text height is derived, so only width handles. */
const TRANSFORMER_CONFIG: Record<CanvasElementType, ElementTransformerConfig> = {
    image: { keepRatio: true, rotateEnabled: true, enabledAnchors: ALL_ANCHORS },
    text: { keepRatio: false, rotateEnabled: true, enabledAnchors: ['middle-left', 'middle-right'] },
}

/** Locked elements get a plain selection outline: no anchors, no rotation handle. */
const LOCKED_CONFIG: ElementTransformerConfig = { keepRatio: true, rotateEnabled: false, enabledAnchors: [] }

export function getTransformerConfig(type: CanvasElementType, locked = false): ElementTransformerConfig {
    return locked ? LOCKED_CONFIG : TRANSFORMER_CONFIG[type]
}
