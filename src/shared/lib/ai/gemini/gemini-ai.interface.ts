export interface IGeminiAiService {
    generateImage(input: {
        prompt: string
        imageBuffer: Buffer
        mimeType: string
    }): Promise<string>
}
