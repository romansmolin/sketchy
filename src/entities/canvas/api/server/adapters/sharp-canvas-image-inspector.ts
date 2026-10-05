import { injectable } from 'inversify'
import sharp from 'sharp'
import type { ICanvasImageInspector, ImageInspection } from '../interfaces/canvas-image-inspector.interface'
import { averageEdgeColor } from '../lib/average-edge-color'

/** EXIF orientations 5–8 rotate by 90°, so browsers display width and height swapped. */
const SWAPPED_ORIENTATIONS = new Set([5, 6, 7, 8])
/** Edge colour is sampled on a small thumbnail: fast, and averages out noise. */
const SAMPLE_SIDE = 16

@injectable()
export class SharpCanvasImageInspector implements ICanvasImageInspector {
    async inspect(url: string): Promise<ImageInspection> {
        const response = await fetch(url)
        if (!response.ok) {
            throw new Error(`Failed to fetch the image (${response.status})`)
        }
        const buffer = Buffer.from(await response.arrayBuffer())
        const metadata = await sharp(buffer).metadata()
        if (!metadata.width || !metadata.height) {
            throw new Error('Could not read the image size')
        }

        const sample = await sharp(buffer)
            .rotate()
            .resize(SAMPLE_SIDE, SAMPLE_SIDE, { fit: 'fill' })
            .ensureAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true })
        const edgeColor = averageEdgeColor(sample.data, sample.info.width, sample.info.height, sample.info.channels)

        // Match what the browser measures for the same file (it applies EXIF orientation).
        const swapped = metadata.orientation !== undefined && SWAPPED_ORIENTATIONS.has(metadata.orientation)
        return swapped
            ? { width: metadata.height, height: metadata.width, edgeColor }
            : { width: metadata.width, height: metadata.height, edgeColor }
    }
}
