import 'server-only'
import { injectable } from 'inversify'
import { IGeminiAiService } from './gemini-ai.interface'
import { GenerateContentResponse, GoogleGenAI, Part } from '@google/genai'

const LOG_PREFIX = '[GeminiAiService]'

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

@injectable()
export class GaminiAiServie implements IGeminiAiService {
    private geminiAiClient: GoogleGenAI
    private model: string

    constructor() {
        this.geminiAiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
        this.model = 'gemini-2.5-flash-image'
    }

    async generateImage(input: {
        prompt: string
        imageBuffer: Buffer
        mimeType: string
    }): Promise<string> {
        const base64Image = input.imageBuffer.toString('base64')
        let lastFinishReason = 'UNKNOWN'

        console.info(`${LOG_PREFIX} generateImage start`, {
            model: this.model,
            prompt: input.prompt,
            inputMimeType: input.mimeType,
            inputBytes: input.imageBuffer.length,
            maxAttempts: MAX_ATTEMPTS,
        })

        for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
            let response: GenerateContentResponse
            try {
                response = await this.geminiAiClient.models.generateContent({
                    model: this.model,
                    contents: [
                        {
                            role: 'user',
                            parts: [
                                {
                                    inlineData: {
                                        data: base64Image,
                                        mimeType: input.mimeType,
                                    },
                                },
                                { text: input.prompt },
                            ],
                        },
                    ],
                })
            } catch (error) {
                console.error(`${LOG_PREFIX} request threw`, {
                    attempt,
                    error: error instanceof Error ? error.message : error,
                })
                throw error
            }

            const candidate = response?.candidates?.[0]
            const parts = candidate?.content?.parts ?? []
            const imagePart = parts.find((p: Part) => p?.inlineData?.data)

            console.info(`${LOG_PREFIX} response`, {
                attempt,
                ...summarizeResponse(response),
            })

            if (imagePart?.inlineData?.data) {
                const base64 = imagePart.inlineData.data as string
                const mimeType =
                    (imagePart.inlineData.mimeType as string | undefined) ?? 'image/png'
                console.info(`${LOG_PREFIX} generateImage ok`, {
                    attempt,
                    outputMimeType: mimeType,
                    outputBytes: Math.floor((base64.length * 3) / 4),
                })
                return `data:${mimeType};base64,${base64}`
            }

            lastFinishReason = candidate?.finishReason ?? 'UNKNOWN'

            if (BLOCKING_FINISH_REASONS.has(lastFinishReason)) {
                console.warn(`${LOG_PREFIX} blocked`, {
                    attempt,
                    finishReason: lastFinishReason,
                    safetyRatings: candidate?.safetyRatings,
                    promptBlockReason: response?.promptFeedback?.blockReason,
                })
                throw new Error(
                    `Image was rejected by the AI content filters (${lastFinishReason}). Try a different photo.`,
                )
            }

            // Transient failure (e.g. IMAGE_OTHER) or empty response — retry.
            if (attempt < MAX_ATTEMPTS) {
                const delay = RETRY_BASE_DELAY_MS * 2 ** (attempt - 1)
                console.warn(`${LOG_PREFIX} no image, retrying`, {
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

            console.error(`${LOG_PREFIX} gave up`, {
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

        throw new Error(
            `Gemini image generation failed (finishReason: ${lastFinishReason}).`,
        )
    }
}
