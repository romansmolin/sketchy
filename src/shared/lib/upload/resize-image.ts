'use client'

export interface ResizeImageOptions {
    /** Longest edge, in pixels, after resizing. */
    maxDimension?: number
    /** JPEG quality, 0–1. */
    quality?: number
    /** Files at or under this size are returned unchanged. */
    skipIfUnderBytes?: number
}

export const RESIZE_DEFAULTS: Required<ResizeImageOptions> = {
    maxDimension: 1600,
    quality: 0.82,
    skipIfUnderBytes: 1.5 * 1024 * 1024,
}

/**
 * Downscales and re-encodes an image client-side before upload. Vercel's
 * Serverless Functions hard-cap the request body at ~4.5MB (not
 * configurable), so a handful of 5MB originals — especially several at once,
 * as in the collage tool — can 413 before our route code ever runs. Shrinking
 * on the client is the only place that can actually prevent that.
 *
 * Falls back to the original file untouched if anything about the resize
 * fails (unsupported API, decode error): never block an upload over this.
 */
export async function resizeImageForUpload(file: File, options: ResizeImageOptions = {}): Promise<File> {
    const { maxDimension, quality, skipIfUnderBytes } = { ...RESIZE_DEFAULTS, ...options }

    if (file.size <= skipIfUnderBytes) return file

    try {
        const bitmap = await createImageBitmap(file)
        const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height))
        const width = Math.max(1, Math.round(bitmap.width * scale))
        const height = Math.max(1, Math.round(bitmap.height * scale))

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
            bitmap.close()
            return file
        }

        ctx.drawImage(bitmap, 0, 0, width, height)
        bitmap.close()

        const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/jpeg', quality),
        )
        if (!blob || blob.size >= file.size) return file

        const name = file.name.replace(/\.[^.]+$/, '') || 'photo'
        return new File([blob], `${name}.jpg`, { type: 'image/jpeg' })
    } catch (error) {
        console.warn('resizeImageForUpload: falling back to original file', error)
        return file
    }
}
