import { describe, expect, it } from 'vitest'
import { isDngFile, MAX_DNG_UPLOAD_BYTES, MAX_IMAGE_UPLOAD_BYTES, validateImageUploadSize } from './upload-formats'

const file = (name: string, size: number, type = '') => ({ name, size, type }) as File

describe('isDngFile', () => {
    it('recognises DNG by extension or MIME type', () => {
        expect(isDngFile(file('IMG_0001.DNG', 1))).toBe(true)
        expect(isDngFile(file('photo', 1, 'image/x-adobe-dng'))).toBe(true)
        expect(isDngFile(file('photo.jpg', 1, 'image/jpeg'))).toBe(false)
    })
})

describe('validateImageUploadSize', () => {
    it('allows a large DNG, since it is converted before upload', () => {
        expect(validateImageUploadSize(file('raw.dng', 80 * 1024 * 1024))).toBeNull()
    })

    it('rejects a DNG over its limit and a JPEG over 5 MB', () => {
        expect(validateImageUploadSize(file('raw.dng', MAX_DNG_UPLOAD_BYTES + 1))).toMatchObject({
            code: 'file-too-large',
            message: 'File too large (max 100 MB for DNG)',
        })
        expect(validateImageUploadSize(file('a.jpg', MAX_IMAGE_UPLOAD_BYTES + 1, 'image/jpeg'))).toMatchObject({
            code: 'file-too-large',
            message: 'File too large (max 5 MB)',
        })
    })

    it('ignores drag previews that have no size yet', () => {
        expect(validateImageUploadSize({} as File)).toBeNull()
    })
})
