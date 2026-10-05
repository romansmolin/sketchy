import type { Accept, FileError } from 'react-dropzone'

/** Server limit for an uploaded photo (PNG/JPEG). */
export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024
/** DNG never reaches the server: it is converted to a JPEG in the browser first. */
export const MAX_DNG_UPLOAD_BYTES = 100 * 1024 * 1024

/** Dropzone `accept` for every photo upload. */
export const IMAGE_UPLOAD_ACCEPT: Accept = {
    'image/png': ['.png'],
    'image/jpeg': ['.jpg', '.jpeg'],
    'image/x-adobe-dng': ['.dng'],
}

export const IMAGE_UPLOAD_FORMATS_LABEL = 'PNG, JPEG or DNG'
/** Short hint under upload areas. */
export const IMAGE_UPLOAD_HINT = 'PNG, JPEG (max 5MB) or DNG'
export const UNSUPPORTED_IMAGE_MESSAGE = `Unsupported format. Use ${IMAGE_UPLOAD_FORMATS_LABEL}`

export function isDngFile(file: Pick<File, 'name' | 'type'>): boolean {
    return file.type === 'image/x-adobe-dng' || file.type === 'image/dng' || /\.dng$/i.test(file.name ?? '')
}

/**
 * Dropzone `validator`: DNG gets its own, larger limit. Use it instead of `maxSize`, and show
 * `error.message` for `file-too-large`.
 */
export function validateImageUploadSize(file: File): FileError | null {
    // While dragging, the browser only exposes items without a size: nothing to check yet.
    if (typeof file.size !== 'number') return null
    if (isDngFile(file)) {
        return file.size > MAX_DNG_UPLOAD_BYTES
            ? { code: 'file-too-large', message: 'File too large (max 100 MB for DNG)' }
            : null
    }
    return file.size > MAX_IMAGE_UPLOAD_BYTES ? { code: 'file-too-large', message: 'File too large (max 5 MB)' } : null
}
