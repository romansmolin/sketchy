export interface ImageEditInput {
    /** One image for a single-photo edit; more than one for a multi-image merge (e.g. collage). */
    images: { buffer: Buffer; mimeType: string }[]
    prompt: string
}

export type ImageEditResult =
    | { kind: 'image'; buffer: Buffer; mimeType: string }
    | { kind: 'text'; text: string }

/**
 * Abstraction over the AI image-editing backend. The rest of the app depends
 * only on this interface; swapping providers (OpenAI, Flux, ...) is a new
 * implementation plus a DI rebind. Stage 3 extends the input with mask/quality.
 *
 * A provider may answer with text (a clarifying question or a refusal to guess)
 * instead of an image; callers get `{ kind: 'text' }` in that case.
 */
export interface IImageEditProvider {
    editImage(input: ImageEditInput): Promise<ImageEditResult>
}
