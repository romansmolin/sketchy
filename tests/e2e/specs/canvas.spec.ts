import { expect, test, type APIRequestContext } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { signIn } from '../support/auth'

const fixture = path.resolve(process.cwd(), 'tests/e2e/fixtures/editor-upload.png')
const MISSING_PROJECT_ID = 'clzzzzzzzzzzzzzzzzzzzzzzzz'

interface BaseImage {
    versionId: string
    url: string
}

/** Projects created by the current test; removed in afterEach even when an assertion fails. */
const createdProjectIds: string[] = []

/** Creates a project from the fixture through the API (same endpoint the upload dropzone uses). */
async function createProject(request: APIRequestContext): Promise<string> {
    const response = await request.post('/api/projects', {
        multipart: {
            file: {
                name: 'editor-upload.png',
                mimeType: 'image/png',
                buffer: fs.readFileSync(fixture),
            },
        },
    })
    expect(response.status()).toBe(201)
    const body = (await response.json()) as { project: { id: string } }
    createdProjectIds.push(body.project.id)
    return body.project.id
}

function documentWithImage(image: { src: string; versionId: string }) {
    return {
        version: 1,
        width: 800,
        height: 600,
        background: { type: 'solid', color: '#ffffff' },
        elements: [
            {
                id: 'el-1',
                type: 'image',
                x: 10,
                y: 20,
                width: 400,
                height: 300,
                rotation: 15,
                opacity: 1,
                src: image.src,
                source: { kind: 'project-version', versionId: image.versionId },
                naturalWidth: 800,
                naturalHeight: 600,
            },
            {
                id: 'el-2',
                type: 'text',
                x: 40,
                y: 40,
                width: 300,
                height: 60,
                rotation: 0,
                opacity: 0.9,
                text: 'Hello canvas',
                fontFamily: 'serif',
                fontSize: 48,
                fontWeight: 700,
                align: 'center',
                fill: '#112233',
                lineHeight: 1.2,
            },
        ],
    }
}

test.describe('Project canvas', () => {
    test.afterEach(async ({ page }) => {
        for (const id of createdProjectIds.splice(0)) {
            await page.request.delete(`/api/projects/${id}`)
        }
    })

    test('opening the canvas of a new project renders the stage', async ({ page }) => {
        await signIn(page)
        const projectId = await createProject(page.request)

        await page.goto(`/editor/${projectId}/canvas`)
        const stage = page.locator('[data-testid="canvas-stage"]')
        await expect(stage).toBeVisible()
        await expect(stage).toHaveAttribute('data-element-count', '1')
    })

    test('canvas document round-trips through GET and PUT', async ({ page }) => {
        await signIn(page)
        const projectId = await createProject(page.request)

        const initial = await page.request.get(`/api/projects/${projectId}/canvas`)
        expect(initial.status()).toBe(200)
        const { document, baseImage, images } = (await initial.json()) as {
            document: unknown
            baseImage: BaseImage | null
            images: BaseImage[]
        }
        expect(document).toBeNull()
        expect(baseImage).not.toBeNull()
        expect(images).toEqual([baseImage])

        const saved = documentWithImage({ src: baseImage!.url, versionId: baseImage!.versionId })
        const put = await page.request.put(`/api/projects/${projectId}/canvas`, {
            data: { document: saved },
        })
        expect(put.status()).toBe(200)

        const reloaded = await page.request.get(`/api/projects/${projectId}/canvas`)
        expect(reloaded.status()).toBe(200)
        expect((await reloaded.json()).document).toEqual(saved)
    })

    test('rejects an invalid document shape (400)', async ({ page }) => {
        await signIn(page)
        const projectId = await createProject(page.request)

        const legacyBackground = await page.request.put(`/api/projects/${projectId}/canvas`, {
            data: {
                document: { version: 1, width: 100, height: 100, background: '#ffffff', elements: [] },
            },
        })
        expect(legacyBackground.status()).toBe(400)
    })

    test('rejects image sources that do not belong to the project (400)', async ({ page }) => {
        await signIn(page)
        const projectId = await createProject(page.request)

        const { baseImage } = (await (
            await page.request.get(`/api/projects/${projectId}/canvas`)
        ).json()) as { baseImage: BaseImage }

        const foreignUrl = await page.request.put(`/api/projects/${projectId}/canvas`, {
            data: {
                document: documentWithImage({
                    src: 'https://example.com/not-this-project.png',
                    versionId: baseImage.versionId,
                }),
            },
        })
        expect(foreignUrl.status()).toBe(400)

        const unknownVersion = await page.request.put(`/api/projects/${projectId}/canvas`, {
            data: {
                document: documentWithImage({ src: baseImage.url, versionId: 'not-a-version' }),
            },
        })
        expect(unknownVersion.status()).toBe(400)
    })

    test('a missing project is 404 for GET and PUT', async ({ page }) => {
        await signIn(page)

        const get = await page.request.get(`/api/projects/${MISSING_PROJECT_ID}/canvas`)
        expect(get.status()).toBe(404)

        const put = await page.request.put(`/api/projects/${MISSING_PROJECT_ID}/canvas`, {
            data: {
                document: {
                    version: 1,
                    width: 100,
                    height: 100,
                    background: { type: 'transparent' },
                    elements: [],
                },
            },
        })
        expect(put.status()).toBe(404)
    })

    test('the legacy canvas is the primary canvas of the multi-canvas API', async ({ page }) => {
        await signIn(page)
        const projectId = await createProject(page.request)
        const { baseImage } = (await (
            await page.request.get(`/api/projects/${projectId}/canvas`)
        ).json()) as { baseImage: BaseImage }
        const saved = documentWithImage({ src: baseImage.url, versionId: baseImage.versionId })
        expect((await page.request.put(`/api/projects/${projectId}/canvas`, { data: { document: saved } })).status()).toBe(
            200
        )

        const list = await page.request.get(`/api/projects/${projectId}/canvases`)
        expect(list.status()).toBe(200)
        const { canvases } = (await list.json()) as { canvases: { id: string; name: string; document: unknown }[] }
        expect(canvases).toHaveLength(1)
        expect(canvases[0]).toMatchObject({ name: 'Main', document: saved })
    })

    test('canvases can be created, saved independently and deleted (never the last one)', async ({ page }) => {
        await signIn(page)
        const projectId = await createProject(page.request)
        const { baseImage } = (await (
            await page.request.get(`/api/projects/${projectId}/canvases`)
        ).json()) as { baseImage: BaseImage }
        const document = documentWithImage({ src: baseImage.url, versionId: baseImage.versionId })

        const create = (name: string) =>
            page.request.post(`/api/projects/${projectId}/canvases`, { data: { name, document } })
        const first = (await (await create('Main')).json()).canvas as { id: string }
        const secondResponse = await create('Story')
        expect(secondResponse.status()).toBe(201)
        const second = (await secondResponse.json()).canvas as { id: string }

        const story = { ...document, width: 1080, height: 1920 }
        const put = await page.request.put(`/api/projects/${projectId}/canvases/${second.id}`, {
            data: { document: story },
        })
        expect(put.status()).toBe(200)

        const { canvases } = (await (await page.request.get(`/api/projects/${projectId}/canvases`)).json()) as {
            canvases: { id: string; document: { width: number } }[]
        }
        expect(canvases.map((canvas) => [canvas.id, canvas.document.width])).toEqual([
            [first.id, 800],
            [second.id, 1080],
        ])

        expect((await page.request.delete(`/api/projects/${projectId}/canvases/${first.id}`)).status()).toBe(204)
        expect((await page.request.delete(`/api/projects/${projectId}/canvases/${second.id}`)).status()).toBe(400)
    })

    test('an unauthenticated request is 401', async ({ request }) => {
        // The `request` fixture has its own cookie jar, so no session is attached.
        const response = await request.get(`/api/projects/${MISSING_PROJECT_ID}/canvas`)
        expect(response.status()).toBe(401)
    })
})
