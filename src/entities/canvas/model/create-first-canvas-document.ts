import { getCanvasPreset } from './canvas-presets'
import { createCanvasDocumentFromImage, type CreateCanvasDocumentFromImageInput } from './create-canvas-document'
import { resizeCanvasDocument } from './resize-canvas-document'
import type { CanvasDocument } from './types'

/**
 * The first canvas of a project. With a format (preset id) the artboard takes the preset size and
 * the photo fills it (cover, like "Fill"); without one — or an unknown one — it matches the photo.
 */
export function createFirstCanvasDocument(
    image: CreateCanvasDocumentFromImageInput,
    presetId: string | null | undefined
): CanvasDocument {
    const document = createCanvasDocumentFromImage(image)
    const preset = presetId ? getCanvasPreset(presetId) : undefined
    // The seeded photo covers its artboard, so resizing keeps it full-bleed.
    return preset ? resizeCanvasDocument(document, preset) : document
}
