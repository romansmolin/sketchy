import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, type GoogleGenAI } from '@google/genai'
import { AppError } from '@/shared/errors/app-error'
import { ErrorCode } from '@/shared/errors/error-codes'
import { AI_FAILED_MESSAGE, AI_UNAVAILABLE_MESSAGE } from './gemini-errors'
import { generateImageContent } from './generate-image-content'

const overloaded = () =>
    new ApiError({
        status: 503,
        message:
            '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}',
    })

const imageResponse = {
    candidates: [
        {
            content: {
                parts: [{ inlineData: { data: Buffer.from('png').toString('base64'), mimeType: 'image/png' } }],
            },
        },
    ],
}

const noImageResponse = { candidates: [{ finishReason: 'IMAGE_OTHER', content: { parts: [] } }] }

function clientWith(generateContent: ReturnType<typeof vi.fn>) {
    return { models: { generateContent } } as unknown as GoogleGenAI
}

async function run(generateContent: ReturnType<typeof vi.fn>) {
    const result = generateImageContent({
        client: clientWith(generateContent),
        model: 'test-model',
        prompt: 'make it pop',
        images: [{ buffer: Buffer.from('in'), mimeType: 'image/png' }],
        logPrefix: '[test]',
    })
    // Settle the promise before the timers run, so a rejection is never unhandled.
    const settled = result.then(
        (value) => ({ value, error: null }),
        (error: unknown) => ({ value: null, error })
    )
    await vi.runAllTimersAsync()
    return settled
}

describe('generateImageContent', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        vi.spyOn(console, 'info').mockImplementation(() => {})
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        vi.spyOn(console, 'error').mockImplementation(() => {})
    })
    afterEach(() => {
        vi.useRealTimers()
        vi.restoreAllMocks()
    })

    it('retries an overloaded model and returns the image once it answers', async () => {
        const generateContent = vi.fn().mockRejectedValueOnce(overloaded()).mockResolvedValueOnce(imageResponse)

        const { value, error } = await run(generateContent)

        expect(error).toBeNull()
        expect(value).toMatchObject({ kind: 'image', mimeType: 'image/png' })
        expect(generateContent).toHaveBeenCalledTimes(2)
    })

    it('says the AI is overloaded, without the raw response, when it stays unavailable', async () => {
        const generateContent = vi.fn().mockRejectedValue(overloaded())

        const { error } = await run(generateContent)

        expect(error).toBeInstanceOf(AppError)
        expect(error).toMatchObject({
            code: ErrorCode.AI_UNAVAILABLE,
            statusCode: 503,
            message: AI_UNAVAILABLE_MESSAGE,
        })
        expect((error as Error).message).not.toContain('{')
        expect(generateContent).toHaveBeenCalledTimes(3)
    })

    it('does not retry a request the API rejects, and hides its details', async () => {
        const generateContent = vi
            .fn()
            .mockRejectedValue(
                new ApiError({ status: 400, message: '{"error":{"code":400,"status":"INVALID_ARGUMENT"}}' })
            )

        const { error } = await run(generateContent)

        expect(error).toMatchObject({ code: ErrorCode.AI_FAILED, message: AI_FAILED_MESSAGE })
        expect(generateContent).toHaveBeenCalledTimes(1)
    })

    it('gives up with the plain failure message when no image ever comes back', async () => {
        const generateContent = vi.fn().mockResolvedValue(noImageResponse)

        const { error } = await run(generateContent)

        expect(error).toMatchObject({ code: ErrorCode.AI_FAILED, message: AI_FAILED_MESSAGE })
        expect(generateContent).toHaveBeenCalledTimes(3)
    })

    it('keeps the content-filter explanation', async () => {
        const generateContent = vi
            .fn()
            .mockResolvedValue({ candidates: [{ finishReason: 'IMAGE_SAFETY', content: { parts: [] } }] })

        const { error } = await run(generateContent)

        expect(error).toBeInstanceOf(AppError)
        expect((error as Error).message).toContain('content filters')
        expect(generateContent).toHaveBeenCalledTimes(1)
    })
})
