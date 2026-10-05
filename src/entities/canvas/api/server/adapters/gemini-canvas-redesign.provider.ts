import 'server-only'
import { injectable } from 'inversify'
import { GoogleGenAI } from '@google/genai'
import type { CanvasRedesignRequest, ICanvasRedesignProvider } from '../interfaces/canvas-redesign-provider.interface'
import {
    buildCanvasRedesignPrompt,
    CANVAS_REDESIGN_RESPONSE_SCHEMA,
    CANVAS_REDESIGN_SYSTEM_INSTRUCTION,
} from './canvas-redesign.prompt'
import { callAiWithRetry } from '@/shared/lib/ai/gemini/gemini-errors'

const LOG_PREFIX = '[GeminiCanvasRedesignProvider]'
const DEFAULT_MODEL = 'gemini-3.8-flash'

/** One structured-output Gemini call that returns all variants; only an overloaded or rate-limited request is retried (charging happens after success). */
@injectable()
export class GeminiCanvasRedesignProvider implements ICanvasRedesignProvider {
    private client: GoogleGenAI
    private model: string

    constructor() {
        this.client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
        this.model = process.env.GEMINI_CANVAS_REDESIGN_MODEL || DEFAULT_MODEL
    }

    async generate(input: CanvasRedesignRequest): Promise<{ variants: unknown[] }> {
        const prompt = buildCanvasRedesignPrompt(input)
        const startedAt = Date.now()

        const response = await callAiWithRetry(
            () =>
                this.client.models.generateContent({
                    model: this.model,
                    contents: [
                        {
                            role: 'user',
                            parts: [
                                {
                                    inlineData: {
                                        data: input.preview.buffer.toString('base64'),
                                        mimeType: input.preview.mimeType,
                                    },
                                },
                                { text: prompt },
                            ],
                        },
                    ],
                    config: {
                        systemInstruction: CANVAS_REDESIGN_SYSTEM_INSTRUCTION,
                        responseMimeType: 'application/json',
                        responseJsonSchema: CANVAS_REDESIGN_RESPONSE_SCHEMA,
                        temperature: 1,
                    },
                }),
            LOG_PREFIX
        )

        const candidate = response.candidates?.[0]
        console.info(`${LOG_PREFIX} response`, {
            model: this.model,
            durationMs: Date.now() - startedAt,
            finishReason: candidate?.finishReason,
            blockReason: response.promptFeedback?.blockReason,
            usage: response.usageMetadata,
        })

        const text = response.text
        if (!text) {
            throw new Error(`Gemini returned no redesign (finishReason: ${candidate?.finishReason ?? 'UNKNOWN'})`)
        }

        let parsed: unknown
        try {
            parsed = JSON.parse(text)
        } catch {
            throw new Error('Gemini returned invalid JSON for the redesign')
        }

        const variants = (parsed as { variants?: unknown })?.variants
        if (!Array.isArray(variants)) {
            throw new Error('Gemini redesign response has no variants array')
        }
        return { variants }
    }
}
