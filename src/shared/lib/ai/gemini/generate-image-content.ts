import 'server-only'
import { GenerateContentResponse, GoogleGenAI, Part } from '@google/genai'

/** Total attempts (initial + retries) for transient image-generation failures. */
const MAX_ATTEMPTS = 3

/** Base backoff in ms; doubled each retry. */
const RETRY_BASE_DELAY_MS = 500

/**
 * Finish reasons that mean the request was rejected deterministically. Retrying
 * the identical request will not help, so fail fast with a user-facing message.
 */
const BLOCKING_FINISH_REASONS = new Set([
    'IMAGE_SAFETY',
    'IMAGE_PROHIBITED_CONTENT',
    'PROHIBITED_CONTENT',
    'SAFETY',
    'RECITATION',
    'BLOCKLIST',
    'SPII',
])

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Compact, log-safe view of a Gemini response (no base64 image blobs). */
const summarizeResponse = (response: GenerateContentResponse) => {
    const candidate = response?.candidates?.[0]
    const parts = candidate?.content?.parts ?? []
    return {
        responseId: response?.responseId,
        modelVersion: response?.modelVersion,
        finishReason: candidate?.finishReason,
        blockReason: response?.promptFeedback?.blockReason,
        safetyRatings: candidate?.safetyRatings,
        promptSafetyRatings: response?.promptFeedback?.safetyRatings,
        parts: parts.map((p: Part) => ({
            hasImage: Boolean(p?.inlineData?.data),
            imageMimeType: p?.inlineData?.mimeType,
            text: p?.text,
        })),
        usage: response?.usageMetadata,
    }
}

export interface GeminiImageRequest {
    client: GoogleGenAI
    model: string
    prompt: string
    /** One image for a single-photo edit; more than one for a multi-image merge (e.g. collage). */
    images: { buffer: Buffer; mimeType: string }[]
    logPrefix: string
    /**
     * When true, a response that carries only text (e.g. the model asking a
     * clarifying question instead of editing the photo) is returned as
     * `{ kind: 'text' }` rather than retried and thrown.
     */
    allowTextResponse?: boolean
}

export type GeminiImageOutput =
    | { kind: 'image'; buffer: Buffer; mimeType: string }
    | { kind: 'text'; text: string }

/**
 * Sends image+prompt to a Gemini image model and returns the generated image,
 * retrying transient failures (e.g. IMAGE_OTHER) and failing fast on content
 * blocks. Shared by the style-transform service and the chat-edit provider.
 */
export async function generateImageContent(req: GeminiImageRequest): Promise<GeminiImageOutput> {
    const { client, model, prompt, images, logPrefix, allowTextResponse } = req
    const imageParts = images.map((image) => ({
        inlineData: { data: image.buffer.toString('base64'), mimeType: image.mimeType },
    }))
    let lastFinishReason = 'UNKNOWN'

    console.info(`${logPrefix} generateImage start`, {
        model,
        prompt,
        inputImages: images.length,
        inputMimeTypes: images.map((image) => image.mimeType),
        inputBytes: images.reduce((sum, image) => sum + image.buffer.length, 0),
        maxAttempts: MAX_ATTEMPTS,
    })

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        let response: GenerateContentResponse
        try {
            response = await client.models.generateContent({
                model,
                contents: [
                    {
                        role: 'user',
                        parts: [...imageParts, { text: prompt }],
                    },
                ],
            })
        } catch (error) {
            console.error(`${logPrefix} request threw`, {
                attempt,
                error: error instanceof Error ? error.message : error,
            })
            throw error
        }

        const candidate = response?.candidates?.[0]
        const parts = candidate?.content?.parts ?? []
        const imagePart = parts.find((p: Part) => p?.inlineData?.data)

        console.info(`${logPrefix} response`, { attempt, ...summarizeResponse(response) })

        if (imagePart?.inlineData?.data) {
            const base64 = imagePart.inlineData.data as string
            const outMime = (imagePart.inlineData.mimeType as string | undefined) ?? 'image/png'
            console.info(`${logPrefix} generateImage ok`, {
                attempt,
                outputMimeType: outMime,
                outputBytes: Math.floor((base64.length * 3) / 4),
            })
            return { kind: 'image', buffer: Buffer.from(base64, 'base64'), mimeType: outMime }
        }

        lastFinishReason = candidate?.finishReason ?? 'UNKNOWN'

        if (BLOCKING_FINISH_REASONS.has(lastFinishReason)) {
            console.warn(`${logPrefix} blocked`, {
                attempt,
                finishReason: lastFinishReason,
                safetyRatings: candidate?.safetyRatings,
                promptBlockReason: response?.promptFeedback?.blockReason,
            })
            throw new Error(
                `Image was rejected by the AI content filters (${lastFinishReason}). Try a different photo.`,
            )
        }

        if (allowTextResponse) {
            const text = parts
                .map((p: Part) => p?.text)
                .filter(Boolean)
                .join('\n')
                .trim()
            if (text) {
                console.info(`${logPrefix} text response (no image)`, {
                    attempt,
                    finishReason: lastFinishReason,
                    text,
                })
                return { kind: 'text', text }
            }
        }

        if (attempt < MAX_ATTEMPTS) {
            const delay = RETRY_BASE_DELAY_MS * 2 ** (attempt - 1)
            console.warn(`${logPrefix} no image, retrying`, {
                attempt,
                finishReason: lastFinishReason,
                retryInMs: delay,
            })
            await sleep(delay)
            continue
        }

        const textFallback = parts
            .map((p: Part) => p?.text)
            .filter(Boolean)
            .join('\n')

        console.error(`${logPrefix} gave up`, {
            attempts: MAX_ATTEMPTS,
            finishReason: lastFinishReason,
            textFallback: textFallback || null,
            lastResponse: summarizeResponse(response),
        })

        throw new Error(
            `Gemini did not return an image after ${MAX_ATTEMPTS} attempts ` +
                `(finishReason: ${lastFinishReason}).` +
                (textFallback ? ` Text response: ${textFallback}` : ''),
        )
    }

    throw new Error(`Gemini image generation failed (finishReason: ${lastFinishReason}).`)
}
