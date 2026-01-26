import 'server-only'
import { injectable } from 'inversify'
import { IGeminiAiService } from './gemini-ai.interface'
import { GoogleGenAI, Part } from '@google/genai'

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

        const response = await this.geminiAiClient.models.generateContent({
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

        const parts = response?.candidates?.[0]?.content?.parts ?? []
        const imagePart = parts.find((p: Part) => p?.inlineData?.data)

        if (!imagePart?.inlineData?.data) {
            const textFallback = parts
                .map((p: Part) => p?.text)
                .filter(Boolean)
                .join('\n')
            throw new Error(
                `Gemini did not return an image. Text response: ${textFallback || '(empty)'}`,
            )
        }

        const base64 = imagePart.inlineData.data as string
        const mimeType = (imagePart.inlineData.mimeType as string | undefined) ?? 'image/png'

        return `data:${mimeType};base64,${base64}`
    }
}
