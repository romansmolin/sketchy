/** A JPEG preview embedded in a DNG: a byte range of the file plus its pixel size. */
export interface DngPreview {
    offset: number
    length: number
    width: number
    height: number
}

const TAG = {
    imageWidth: 256,
    imageLength: 257,
    compression: 259,
    photometric: 262,
    stripOffsets: 273,
    orientation: 274,
    stripByteCounts: 279,
    subIfds: 330,
    jpegOffset: 513,
    jpegLength: 514,
} as const

/** Old-style (6) and new-style (7) JPEG compression. */
const JPEG_COMPRESSION = new Set([6, 7])
/** CFA and LinearRaw: sensor data, even when stored as (lossless) JPEG. */
const RAW_PHOTOMETRIC = new Set([32803, 34892])
/** Guards against malformed files with looping or absurdly deep IFD chains. */
const MAX_IFDS = 32

const TYPE_SIZE: Record<number, number> = { 3: 2, 4: 4, 13: 4 }

/**
 * Finds the largest JPEG preview inside a DNG (TIFF-based) file, and the photo's orientation
 * from IFD0. Previews are usually stored without their own orientation, so the caller rotates.
 */
export function findDngPreview(bytes: Uint8Array): { preview: DngPreview | null; orientation: number } {
    const none = { preview: null, orientation: 1 }
    if (bytes.length < 8) return none
    const order = String.fromCharCode(bytes[0], bytes[1])
    if (order !== 'II' && order !== 'MM') return none
    const littleEndian = order === 'II'
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    if (view.getUint16(2, littleEndian) !== 42) return none

    const readValues = (entryOffset: number): number[] => {
        const type = view.getUint16(entryOffset + 2, littleEndian)
        const count = view.getUint32(entryOffset + 4, littleEndian)
        const size = TYPE_SIZE[type]
        if (!size || count === 0 || count > 1024) return []
        const inline = size * count <= 4
        const start = inline ? entryOffset + 8 : view.getUint32(entryOffset + 8, littleEndian)
        if (start + size * count > bytes.length) return []
        const values: number[] = []
        for (let i = 0; i < count; i++) {
            const at = start + i * size
            values.push(size === 2 ? view.getUint16(at, littleEndian) : view.getUint32(at, littleEndian))
        }
        return values
    }

    const readIfd = (offset: number) => {
        if (offset < 8 || offset + 2 > bytes.length) return null
        const count = view.getUint16(offset, littleEndian)
        const end = offset + 2 + count * 12
        if (end + 4 > bytes.length) return null
        const tags = new Map<number, number[]>()
        for (let i = 0; i < count; i++) {
            const entryOffset = offset + 2 + i * 12
            tags.set(view.getUint16(entryOffset, littleEndian), readValues(entryOffset))
        }
        return { tags, next: view.getUint32(end, littleEndian) }
    }

    const previewOf = (tags: Map<number, number[]>): DngPreview | null => {
        const first = (tag: number) => tags.get(tag)?.[0]
        if (!JPEG_COMPRESSION.has(first(TAG.compression) ?? 0)) return null
        if (RAW_PHOTOMETRIC.has(first(TAG.photometric) ?? 0)) return null
        const width = first(TAG.imageWidth)
        const height = first(TAG.imageLength)
        let offset = first(TAG.jpegOffset)
        let length = first(TAG.jpegLength)
        if (offset === undefined || length === undefined) {
            // A preview in several strips can't be handed to the browser as one JPEG.
            if (tags.get(TAG.stripOffsets)?.length !== 1) return null
            offset = first(TAG.stripOffsets)
            length = first(TAG.stripByteCounts)
        }
        if (!width || !height || offset === undefined || !length) return null
        if (offset + length > bytes.length || bytes[offset] !== 0xff || bytes[offset + 1] !== 0xd8) return null
        return { offset, length, width, height }
    }

    let orientation = 1
    let best: DngPreview | null = null
    const visited = new Set<number>()
    const queue = [view.getUint32(4, littleEndian)]
    while (queue.length && visited.size < MAX_IFDS) {
        const offset = queue.shift()!
        if (visited.has(offset)) continue
        visited.add(offset)
        const ifd = readIfd(offset)
        if (!ifd) continue
        if (visited.size === 1) orientation = ifd.tags.get(TAG.orientation)?.[0] ?? 1
        const preview = previewOf(ifd.tags)
        if (preview && (!best || preview.width * preview.height > best.width * best.height)) best = preview
        queue.push(...(ifd.tags.get(TAG.subIfds) ?? []))
        if (ifd.next) queue.push(ifd.next)
    }

    return { preview: best, orientation: orientation >= 1 && orientation <= 8 ? orientation : 1 }
}

/** Smallest long edge worth editing; below it the preview is only a thumbnail. */
export const MIN_DNG_PREVIEW_EDGE = 1024

export function isUsableDngPreview(preview: DngPreview | null): preview is DngPreview {
    return preview !== null && Math.max(preview.width, preview.height) >= MIN_DNG_PREVIEW_EDGE
}
