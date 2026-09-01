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
        this.model = 'gemini-2.5-flash-image'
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
            imageBuffer: input.imageBuffer,
            mimeType: input.mimeType,
            logPrefix: LOG_PREFIX,
        })

        return `data:${result.mimeType};base64,${result.buffer.toString('base64')}`
    }
}
