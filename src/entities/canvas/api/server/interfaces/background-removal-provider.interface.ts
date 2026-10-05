export interface BackgroundRemovalImage {
    buffer: Buffer
    mimeType: string
}

/** Removes an image's background. The result should keep transparency (PNG/WebP). */
export interface IBackgroundRemovalProvider {
    /** False when no provider is configured; callers must not charge or call `removeBackground`. */
    isAvailable(): boolean
    removeBackground(input: BackgroundRemovalImage): Promise<BackgroundRemovalImage>
}
