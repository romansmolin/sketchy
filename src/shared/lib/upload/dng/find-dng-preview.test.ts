import { describe, expect, it } from 'vitest'
import { findDngPreview, isUsableDngPreview } from './find-dng-preview'

const SHORT = 3
const LONG = 4

type Entry = [tag: number, type: number, values: number[]]

/** Placeholder value: the offset of the IFD's own blob. */
const BLOB = -1

/** Fake JPEG bytes: only the SOI marker matters to the parser. */
const jpeg = (length: number) => {
    const bytes = new Uint8Array(length)
    bytes.set([0xff, 0xd8, 0xff])
    return bytes
}

/**
 * Builds a little/big-endian TIFF: IFD0 (plus optional SubIFDs), each IFD followed by its blob.
 * A `BLOB` value is replaced by the offset of that IFD's blob. IFDs marked `sub` hang off IFD0's SubIFDs.
 */
function buildTiff(ifds: { entries: Entry[]; blob?: Uint8Array; sub?: boolean }[], littleEndian = true) {
    const layout: { offset: number; blobOffset: number }[] = []
    let cursor = 8
    const hasSubIfds = ifds.some((ifd) => ifd.sub)
    for (const [index, ifd] of ifds.entries()) {
        const entryCount = ifd.entries.length + (index === 0 && hasSubIfds ? 1 : 0)
        const size = 2 + entryCount * 12 + 4
        layout.push({ offset: cursor, blobOffset: cursor + size })
        cursor += size + (ifd.blob?.length ?? 0)
    }
    const buffer = new ArrayBuffer(cursor)
    const view = new DataView(buffer)
    const bytes = new Uint8Array(buffer)
    bytes.set(littleEndian ? [0x49, 0x49] : [0x4d, 0x4d])
    view.setUint16(2, 42, littleEndian)
    view.setUint32(4, layout[0].offset, littleEndian)

    const subOffsets = layout.filter((_, index) => ifds[index].sub).map((item) => item.offset)
    ifds.forEach((ifd, index) => {
        const { offset, blobOffset } = layout[index]
        const entries = ifd.entries.map(([tag, type, values]): Entry => {
            if (values[0] === BLOB) return [tag, type, [blobOffset]]
            return [tag, type, values]
        })
        if (index === 0 && subOffsets.length) entries.push([330, LONG, subOffsets])
        view.setUint16(offset, entries.length, littleEndian)
        entries.forEach(([tag, type, values], entryIndex) => {
            const at = offset + 2 + entryIndex * 12
            view.setUint16(at, tag, littleEndian)
            view.setUint16(at + 2, type, littleEndian)
            view.setUint32(at + 4, values.length, littleEndian)
            if (type === SHORT && values.length <= 2) {
                values.forEach((value, i) => view.setUint16(at + 8 + i * 2, value, littleEndian))
            } else if (values.length === 1) {
                view.setUint32(at + 8, values[0], littleEndian)
            } else {
                throw new Error('test builder: only inline values')
            }
        })
        // Next-IFD offset: 0, the chain ends here.
        view.setUint32(offset + 2 + entries.length * 12, 0, littleEndian)
        if (ifd.blob) bytes.set(ifd.blob, blobOffset)
    })
    return bytes
}

const previewIfd = (width: number, height: number, length: number, extra: Entry[] = []) => ({
    entries: [
        [254, LONG, [1]],
        [256, LONG, [width]],
        [257, LONG, [height]],
        [259, SHORT, [7]],
        [262, SHORT, [6]],
        [273, LONG, [BLOB]],
        [279, LONG, [length]],
        ...extra,
    ] as Entry[],
    blob: jpeg(length),
})

const rawIfd = (length: number) => ({
    entries: [
        [254, LONG, [0]],
        [256, LONG, [6000]],
        [257, LONG, [4000]],
        [259, SHORT, [7]],
        [262, SHORT, [32803]],
        [273, LONG, [BLOB]],
        [279, LONG, [length]],
    ] as Entry[],
    blob: jpeg(length),
    sub: true,
})

describe('findDngPreview', () => {
    it('finds the JPEG preview and skips the lossless-JPEG raw data', () => {
        const bytes = buildTiff([previewIfd(1800, 1200, 64, [[274, SHORT, [6]]]), rawIfd(128)])

        const result = findDngPreview(bytes)

        expect(result.orientation).toBe(6)
        expect(result.preview).toMatchObject({ width: 1800, height: 1200, length: 64 })
        expect(Array.from(bytes.subarray(result.preview!.offset, result.preview!.offset + 2))).toEqual([0xff, 0xd8])
    })

    it('picks the largest preview among the SubIFDs', () => {
        const big = { ...previewIfd(4000, 3000, 96), sub: true }
        const bytes = buildTiff([previewIfd(256, 171, 32), big])

        expect(findDngPreview(bytes).preview).toMatchObject({ width: 4000, height: 3000, length: 96 })
    })

    it('reads big-endian files', () => {
        const bytes = buildTiff([previewIfd(2048, 1536, 48)], false)
        expect(findDngPreview(bytes).preview).toMatchObject({ width: 2048, height: 1536 })
    })

    it('returns no preview when there is only raw data', () => {
        const bytes = buildTiff([{ entries: [[254, LONG, [0]], [274, SHORT, [1]]] }, rawIfd(64)])
        expect(findDngPreview(bytes)).toEqual({ preview: null, orientation: 1 })
    })

    it('ignores previews that point outside the file or are not JPEG', () => {
        const outside = previewIfd(1800, 1200, 64)
        outside.entries[6] = [279, LONG, [10_000]]
        const notJpeg = { ...previewIfd(1800, 1200, 64), blob: new Uint8Array(64) }

        expect(findDngPreview(buildTiff([outside])).preview).toBeNull()
        expect(findDngPreview(buildTiff([notJpeg])).preview).toBeNull()
    })

    it('rejects files that are not TIFF-based', () => {
        expect(findDngPreview(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]))).toEqual({
            preview: null,
            orientation: 1,
        })
    })
})

describe('isUsableDngPreview', () => {
    it('accepts a preview whose long edge is at least 1024 px', () => {
        expect(isUsableDngPreview({ offset: 0, length: 1, width: 1024, height: 683 })).toBe(true)
        expect(isUsableDngPreview({ offset: 0, length: 1, width: 640, height: 1024 })).toBe(true)
    })

    it('rejects a thumbnail or no preview at all', () => {
        expect(isUsableDngPreview({ offset: 0, length: 1, width: 256, height: 171 })).toBe(false)
        expect(isUsableDngPreview(null)).toBe(false)
    })
})
