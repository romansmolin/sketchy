import sharp from 'sharp'
import type { GenerationStyle } from '@/entities/generation/model/types'

/**
 * Image processing for stub transformations
 * Applies deterministic effects based on style
 */

const MAX_DIMENSION = 2048

export class ImageProcessor {
    /**
     * Process image with selected style
     */
    static async processImage(inputBuffer: Buffer, style: GenerationStyle): Promise<Buffer> {
        let pipeline = sharp(inputBuffer)

        // Normalize size
        const metadata = await pipeline.metadata()
        if (metadata.width && metadata.width > MAX_DIMENSION) {
            pipeline = pipeline.resize(MAX_DIMENSION, null, { fit: 'inside', withoutEnlargement: true })
        }

        // Apply style-specific transformations
        if (style === 'drawing') {
            pipeline = await this.applyDrawingStyle(pipeline)
        } else if (style === 'comics') {
            pipeline = await this.applyComicsStyle(pipeline)
        }

        // Add watermark
        const watermarkedBuffer = await this.addWatermark(pipeline, style)

        return watermarkedBuffer
    }

    /**
     * Drawing style: grayscale + enhanced contrast
     */
    private static async applyDrawingStyle(pipeline: sharp.Sharp): Promise<sharp.Sharp> {
        return pipeline
            .greyscale()
            .modulate({ brightness: 1.1 })
            .linear(1.5, -(128 * 0.5)) // Increase contrast
    }

    /**
     * Comics style: posterize + edge enhancement
     */
    private static async applyComicsStyle(pipeline: sharp.Sharp): Promise<sharp.Sharp> {
        return pipeline
            .modulate({ saturation: 1.5 }) // Boost saturation
            .sharpen({ sigma: 2 }) // Edge enhancement
            .linear(1.2, -(128 * 0.2)) // Slight contrast boost
    }

    /**
     * Add watermark text to image
     */
    private static async addWatermark(pipeline: sharp.Sharp, style: GenerationStyle): Promise<Buffer> {
        const watermarkText = style.toUpperCase()
        const image = await pipeline.toBuffer()
        const metadata = await sharp(image).metadata()

        const width = metadata.width || 800
        const height = metadata.height || 600

        // Create SVG watermark
        const svg = `
            <svg width="${width}" height="${height}">
                <text
                    x="50%"
                    y="95%"
                    font-family="Arial, sans-serif"
                    font-size="24"
                    font-weight="bold"
                    fill="rgba(255, 255, 255, 0.7)"
                    text-anchor="middle"
                >${watermarkText} PREVIEW</text>
            </svg>
        `

        return sharp(image)
            .composite([
                {
                    input: Buffer.from(svg),
                    gravity: 'south',
                },
            ])
            .toBuffer()
    }

    /**
     * Validate image file
     */
    static async validateImage(buffer: Buffer): Promise<{ valid: boolean; error?: string }> {
        try {
            const metadata = await sharp(buffer).metadata()

            if (!metadata.format) {
                return { valid: false, error: 'Invalid image format' }
            }

            if (!['jpeg', 'png', 'webp'].includes(metadata.format)) {
                return { valid: false, error: 'Unsupported format. Use JPEG, PNG, or WebP' }
            }

            return { valid: true }
        } catch (error) {
            return { valid: false, error: 'Failed to process image' }
        }
    }
}
