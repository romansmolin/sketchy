import 'server-only'
import { injectable } from 'inversify'
import { IGeminiAiService } from './gemini-ai.interface'
import { GoogleGenAI } from '@google/genai'
import { generateImageContent } from './generate-image-content'

const LOG_PREFIX = '[GeminiAiService]'

@injectable()
export class GaminiAiServie implements IGeminiAiService {
    private geminiAiClient: GoogleGenAI
    private model: string

    constructor() {
        this.geminiAiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
        this.model = 'gemini-3.1-flash-image-preview'
    }

    async generateImage(input: {
        prompt: string
        imageBuffer: Buffer
        mimeType: string
    }): Promise<string> {
        const result = await generateImageContent({
            client: this.geminiAiClient,
            model: this.model,
            prompt: input.prompt,
            images: [{ buffer: input.imageBuffer, mimeType: input.mimeType }],
            logPrefix: LOG_PREFIX,
        })

        if (result.kind !== 'image') {
            // The style flow never opts into text responses, so this branch is
            // unreachable; guard the type and fail like a missing image.
            throw new Error('Gemini did not return an image')
        }

        return `data:${result.mimeType};base64,${result.buffer.toString('base64')}`
    }
}
