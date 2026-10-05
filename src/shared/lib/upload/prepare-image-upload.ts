'use client'

import { toast } from 'sonner'
import { apiErrorMessage } from '@/shared/api/client/api-error-message'
import { convertDngToJpeg, DngConversionError } from './dng/convert-dng'
import { resizeImageForUpload, RESIZE_DEFAULTS, type ResizeImageOptions } from './resize-image'
import { isDngFile } from './upload-formats'

/**
 * Every photo goes through here before upload: DNG becomes a JPEG (from its embedded preview),
 * anything else is downscaled. Throws, with a message fit for a toast, when a DNG can't be read.
 */
export async function prepareImageUpload(file: File, options: ResizeImageOptions = {}): Promise<File> {
    if (!isDngFile(file)) return resizeImageForUpload(file, options)

    const { maxDimension, quality } = { ...RESIZE_DEFAULTS, ...options }
    const progress = toast.loading('Converting DNG…')
    try {
        return await convertDngToJpeg(file, { maxDimension, quality })
    } finally {
        toast.dismiss(progress)
    }
}

/** Toast text for a failed prepare + upload: the server's message, the DNG problem, or a fallback. */
export function uploadErrorMessage(error: unknown): string {
    if (error instanceof DngConversionError) return error.message
    return apiErrorMessage(error) ?? 'Upload failed'
}
