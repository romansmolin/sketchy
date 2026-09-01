export interface ImageEditInput {
    imageBuffer: Buffer
    mimeType: string
    prompt: string
}

export interface ImageEditResult {
    buffer: Buffer
    mimeType: string
}

/**
 * Abstraction over the AI image-editing backend. The rest of the app depends
 * only on this interface; swapping providers (OpenAI, Flux, ...) is a new
 * implementation plus a DI rebind. Stage 3 extends the input with mask/quality.
 */
export interface IImageEditProvider {
    editImage(input: ImageEditInput): Promise<ImageEditResult>
}
