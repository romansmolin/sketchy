'use client'

import { findDngPreview, isUsableDngPreview } from './find-dng-preview'
import { orientationTransform } from './orientation'

export const DNG_WITHOUT_PREVIEW_MESSAGE = 'This DNG has no usable preview. Export it as JPEG and try again.'

/** A DNG we can't turn into a JPEG; its message is meant for the user. */
export class DngConversionError extends Error {
    constructor() {
        super(DNG_WITHOUT_PREVIEW_MESSAGE)
        this.name = 'DngConversionError'
    }
}

/**
 * Turns a DNG into an upright JPEG using the preview the camera embedded in it. Browsers can't
 * decode RAW data, and the server never receives DNG (it is far over the upload limit).
 */
export async function convertDngToJpeg(
    file: File,
    { maxDimension, quality }: { maxDimension: number; quality: number }
): Promise<File> {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const { preview, orientation } = findDngPreview(bytes)
    if (!isUsableDngPreview(preview)) throw new DngConversionError()

    let bitmap: ImageBitmap
    try {
        const jpeg = new Blob([bytes.subarray(preview.offset, preview.offset + preview.length)], {
            type: 'image/jpeg',
        })
        bitmap = await createImageBitmap(jpeg)
    } catch {
        throw new DngConversionError()
    }

    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const upright = orientationTransform(orientation, width, height)

    const canvas = document.createElement('canvas')
    canvas.width = upright.width
    canvas.height = upright.height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
        bitmap.close()
        throw new DngConversionError()
    }
    ctx.setTransform(...upright.matrix)
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (!blob) throw new DngConversionError()

    const name = file.name.replace(/\.[^.]+$/, '') || 'photo'
    return new File([blob], `${name}.jpg`, { type: 'image/jpeg' })
}
