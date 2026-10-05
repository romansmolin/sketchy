import { projectVersionImageUrl, type ProjectCanvasImageDto } from '../api/client/services/canvas.service'
import type { CanvasImageContent } from './types'

/** Natural size of a same-origin image (always the proxy URL, never raw S3). */
export function measureImage(src: string): Promise<{ width: number; height: number }> {
    return new Promise((resolve, reject) => {
        const image = new Image()
        image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight })
        image.onerror = () => reject(new Error(`Could not load image ${src}`))
        image.src = src
    })
}

/** A project image measured through the proxy, ready to place on a canvas. */
export async function loadProjectImageContent(
    projectId: string,
    image: ProjectCanvasImageDto
): Promise<CanvasImageContent> {
    const size = await measureImage(projectVersionImageUrl(projectId, image.versionId))
    return {
        src: image.url,
        source: { kind: 'project-version', versionId: image.versionId },
        naturalWidth: size.width,
        naturalHeight: size.height,
    }
}
