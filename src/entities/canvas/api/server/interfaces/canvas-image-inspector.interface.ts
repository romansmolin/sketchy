export interface ImageDimensions {
    width: number
    height: number
}

export interface ImageInspection extends ImageDimensions {
    /** Average colour of the image's outer edge (`#rrggbb`), to fill around a fitted photo. */
    edgeColor: string
}

/** Reads a stored project image (server side, for canvas generation). */
export interface ICanvasImageInspector {
    inspect(url: string): Promise<ImageInspection>
}
