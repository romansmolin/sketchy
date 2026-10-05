import 'server-only'
import { injectable } from 'inversify'
import { GoogleGenAI } from '@google/genai'
import { generateImageContent } from '@/shared/lib/ai/gemini/generate-image-content'
import type {
    IImageEditProvider,
    ImageEditInput,
    ImageEditResult,
} from '../interfaces/image-edit-provider.interface'

const LOG_PREFIX = '[GeminiImageEditProvider]'

@injectable()
export class GeminiImageEditProvider implements IImageEditProvider {
    private client: GoogleGenAI
    private model: string

    constructor() {
        this.client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
        this.model = 'gemini-3.1-flash-image-preview'
    }

    async editImage(input: ImageEditInput): Promise<ImageEditResult> {
        return generateImageContent({
            client: this.client,
            model: this.model,
            prompt: input.prompt,
            images: input.images,
            logPrefix: LOG_PREFIX,
            allowTextResponse: true,
        })
    }
}
