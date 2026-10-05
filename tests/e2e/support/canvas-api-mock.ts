import type { Page, Route } from '@playwright/test'

export interface MockProjectImage {
    versionId: string
    url: string
}

export interface MockCanvas<TDocument> {
    id: string
    name: string
    position: number
    document: TDocument | null
    updatedAt: string
}

/**
 * In-memory project canvases endpoints (`/canvases`, `/canvases/:id`). The canvas tables may not
 * be migrated in the test DB; everything else (image proxy, credits, premium actions) stays real
 * unless a test routes it explicitly.
 */
export async function mockCanvasApi<TDocument>(page: Page, projectId: string, images: MockProjectImage[]) {
    const canvases: MockCanvas<TDocument>[] = []
    const saves: Array<{ canvasId: string; document: TDocument }> = []
    let sequence = 0

    const addCanvas = (name: string, document: TDocument) => {
        const canvas: MockCanvas<TDocument> = {
            id: `canvas-${++sequence}`,
            name,
            position: canvases.length,
            document,
            updatedAt: new Date().toISOString(),
        }
        canvases.push(canvas)
        return canvas
    }

    await page.route(`**/api/projects/${projectId}/canvases`, async (route: Route) => {
        const request = route.request()
        if (request.method() === 'GET') {
            await route.fulfill({ json: { canvases, baseImage: images.at(-1) ?? null, images } })
            return
        }
        if (request.method() === 'POST') {
            const { name, document } = request.postDataJSON() as { name: string; document: TDocument }
            await route.fulfill({ status: 201, json: { canvas: addCanvas(name, document) } })
            return
        }
        await route.fallback()
    })

    await page.route(`**/api/projects/${projectId}/canvases/*`, async (route: Route) => {
        const request = route.request()
        const canvasId = new URL(request.url()).pathname.split('/').pop() ?? ''
        if (canvasId === 'series') {
            await route.fallback()
            return
        }
        const canvas = canvases.find((candidate) => candidate.id === canvasId)
        if (!canvas) {
            await route.fulfill({ status: 404, json: { error: 'Canvas not found' } })
            return
        }
        if (request.method() === 'PUT') {
            const { document } = request.postDataJSON() as { document: TDocument }
            canvas.document = document
            saves.push({ canvasId, document })
            await route.fulfill({ json: { document } })
            return
        }
        if (request.method() === 'DELETE') {
            canvases.splice(canvases.indexOf(canvas), 1)
            await route.fulfill({ status: 204 })
            return
        }
        await route.fallback()
    })

    return {
        canvases,
        addCanvas,
        /** Latest document written by autosave (any canvas); null before the first save. */
        lastSaved: () => saves.at(-1)?.document ?? null,
        lastSaveOf: (canvasId: string) => saves.filter((save) => save.canvasId === canvasId).at(-1)?.document ?? null,
    }
}
