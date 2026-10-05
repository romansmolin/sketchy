import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { signIn } from '../support/auth'
import { mockCanvasApi } from '../support/canvas-api-mock'

const fixture = path.resolve(process.cwd(), 'tests/e2e/fixtures/editor-upload.png')
const MISSING_PROJECT_ID = 'clzzzzzzzzzzzzzzzzzzzzzzzz'

interface ProjectImage {
    versionId: string
    url: string
}

interface StoredElement {
    id: string
    type: 'image' | 'text'
    text?: string
    fontSize?: number
}

interface StoredDocument {
    background: { type: 'transparent' } | { type: 'solid'; color: string }
    elements: StoredElement[]
}

/** Projects created by the current test; removed in afterEach even when an assertion fails. */
const createdProjectIds: string[] = []

async function createProject(request: APIRequestContext): Promise<{ projectId: string; images: ProjectImage[] }> {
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
    const { project } = (await response.json()) as { project: { id: string } }
    createdProjectIds.push(project.id)

    const detail = await request.get(`/api/projects/${project.id}`)
    expect(detail.status()).toBe(200)
    const { versions } = (await detail.json()) as {
        versions: { id: string; status: string; imageUrl: string | null }[]
    }
    const images = versions
        .filter((version) => version.status === 'completed' && version.imageUrl)
        .map((version) => ({ versionId: version.id, url: version.imageUrl as string }))
    expect(images.length).toBeGreaterThan(0)

    return { projectId: project.id, images }
}

async function openCanvas(page: Page) {
    await signIn(page)
    const { projectId, images } = await createProject(page.request)
    const canvas = await mockCanvasApi<StoredDocument>(page, projectId, images)
    return { projectId, images, canvas }
}

const stage = (page: Page) => page.locator('[data-testid="canvas-stage"]')

/** Clicks the middle of the stage, where the seeded full-artboard image is. */
async function selectCenterElement(page: Page) {
    const box = await stage(page).boundingBox()
    expect(box).not.toBeNull()
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2)
    await expect(stage(page)).not.toHaveAttribute('data-selected-element-id', '')
}

test.describe('Canvas workspace', () => {
    test.afterEach(async ({ page }) => {
        for (const id of createdProjectIds.splice(0)) {
            await page.request.delete(`/api/projects/${id}`)
        }
    })

    test('renders the project image', async ({ page }) => {
        const { projectId } = await openCanvas(page)

        await page.goto(`/editor/${projectId}/canvas`)
        await expect(stage(page)).toHaveAttribute('data-element-count', '1')
    })

    test('adding text adds an element and autosaves it', async ({ page }) => {
        const { projectId, canvas } = await openCanvas(page)

        await page.goto(`/editor/${projectId}/canvas`)
        await expect(stage(page)).toHaveAttribute('data-element-count', '1')

        await page.locator('[data-testid="canvas-add-text"]').click()
        await expect(stage(page)).toHaveAttribute('data-element-count', '2')

        await expect
            .poll(() => canvas.lastSaved()?.elements.some((element) => element.type === 'text') ?? false)
            .toBe(true)
        await expect(page.locator('[data-testid="canvas-save-status"]')).toHaveAttribute('data-status', 'saved')
    })

    test('editing text content and font size is saved', async ({ page }) => {
        const { projectId, canvas } = await openCanvas(page)

        await page.goto(`/editor/${projectId}/canvas`)
        await page.locator('[data-testid="canvas-add-text"]').click()
        await expect(stage(page)).toHaveAttribute('data-element-count', '2')

        await page.locator('[data-testid="canvas-text-content"]').fill('Summer sale')
        const fontSize = page.locator('[data-testid="canvas-font-size"]')
        await fontSize.fill('72')
        await fontSize.press('Enter')

        await expect
            .poll(() => {
                const text = canvas.lastSaved()?.elements.find((element) => element.type === 'text')
                return text ? { text: text.text, fontSize: text.fontSize } : null
            })
            .toEqual({ text: 'Summer sale', fontSize: 72 })
    })

    test('duplicate and delete change the element count', async ({ page }) => {
        const { projectId } = await openCanvas(page)

        await page.goto(`/editor/${projectId}/canvas`)
        await page.locator('[data-testid="canvas-add-text"]').click()
        await expect(stage(page)).toHaveAttribute('data-element-count', '2')

        await page.locator('[data-testid="canvas-duplicate"]').click()
        await expect(stage(page)).toHaveAttribute('data-element-count', '3')

        await page.locator('[data-testid="canvas-delete"]').click()
        await expect(stage(page)).toHaveAttribute('data-element-count', '2')
    })

    test('a transparent background is saved', async ({ page }) => {
        const { projectId, canvas } = await openCanvas(page)

        await page.goto(`/editor/${projectId}/canvas`)
        await expect(stage(page)).toHaveAttribute('data-element-count', '1')

        await page.locator('[data-testid="canvas-background-transparent"]').click()

        await expect.poll(() => canvas.lastSaved()?.background.type ?? null).toBe('transparent')
    })

    test('standard export downloads a PNG', async ({ page }) => {
        const { projectId } = await openCanvas(page)

        await page.goto(`/editor/${projectId}/canvas`)
        await expect(stage(page)).toHaveAttribute('data-element-count', '1')

        const exportButton = page.locator('[data-testid="canvas-export-standard"]')
        await expect(exportButton).toBeEnabled()
        const downloadPromise = page.waitForEvent('download')
        await exportButton.click()
        const download = await downloadPromise
        // Named after the canvas (the first canvas is "Main").
        expect(download.suggestedFilename()).toBe('main.png')
    })

    test('HD export with insufficient credits shows the buy-credits modal and does not download', async ({
        page,
    }) => {
        const { projectId } = await openCanvas(page)
        await page.route(`**/api/projects/${projectId}/canvas/hd-export`, (route) =>
            route.fulfill({ status: 400, json: { error: 'Insufficient credits' } })
        )
        let downloads = 0
        page.on('download', () => {
            downloads += 1
        })

        await page.goto(`/editor/${projectId}/canvas`)
        await expect(stage(page)).toHaveAttribute('data-element-count', '1')

        const hdButton = page.locator('[data-testid="canvas-export-hd"]')
        await expect(hdButton).toBeEnabled()
        await hdButton.click()

        const modal = page.locator('[data-testid="canvas-insufficient-modal"]')
        await expect(modal).toBeVisible()
        await expect(modal.getByRole('link', { name: 'Buy credits' })).toHaveAttribute('href', '/wallet')
        expect(downloads).toBe(0)
    })

    test('HD export downloads after a successful charge', async ({ page }) => {
        const { projectId } = await openCanvas(page)
        let charges = 0
        await page.route(`**/api/projects/${projectId}/canvas/hd-export`, (route) => {
            charges += 1
            return route.fulfill({ status: 200, json: { balance: 100 } })
        })

        await page.goto(`/editor/${projectId}/canvas`)
        await expect(stage(page)).toHaveAttribute('data-element-count', '1')

        const hdButton = page.locator('[data-testid="canvas-export-hd"]')
        await expect(hdButton).toBeEnabled()
        const downloadPromise = page.waitForEvent('download')
        await hdButton.click()
        const download = await downloadPromise
        expect(download.suggestedFilename()).toBe('main-hd.png')
        expect(charges).toBe(1)
    })

    test('remove background explains it is coming soon (no provider configured)', async ({ page }) => {
        const { projectId } = await openCanvas(page)

        await page.goto(`/editor/${projectId}/canvas`)
        await expect(stage(page)).toHaveAttribute('data-element-count', '1')

        await selectCenterElement(page)
        // Lives in the image inspector (removed from the toolbar).
        const removeButton = page.locator('[data-testid="canvas-image-remove-background"]')
        await expect(removeButton).toBeEnabled()
        await removeButton.click()

        await expect(page.getByText(/Background removal is coming soon/)).toBeVisible()
        await expect(stage(page)).toHaveAttribute('data-element-count', '1')
    })

    test('?add=<versionId> adds the image once and removes the param', async ({ page }) => {
        const { projectId, images } = await openCanvas(page)

        await page.goto(`/editor/${projectId}/canvas?add=${images[0].versionId}`)
        await expect(stage(page)).toHaveAttribute('data-element-count', '2')
        // `add` is dropped; only the active canvas id stays in the URL.
        await expect(page).toHaveURL(new RegExp(`/editor/${projectId}/canvas\\?canvas=[^&]+$`))
        await expect(stage(page)).toHaveAttribute('data-element-count', '2')
    })

    test('the free PNG export says it is free', async ({ page }) => {
        const { projectId } = await openCanvas(page)
        await page.goto(`/editor/${projectId}/canvas`)
        await expect(page.locator('[data-testid="canvas-export-standard"] [data-testid="price-tag"]')).toHaveText('Free')
    })

    test('the editor toolbar keeps only editing actions', async ({ page }) => {
        const { projectId } = await openCanvas(page)
        await page.goto(`/editor/${projectId}/canvas`)
        await expect(stage(page)).toHaveAttribute('data-element-count', '1')

        const toolbar = page.getByRole('toolbar', { name: 'Canvas tools' })
        for (const testId of ['canvas-add-text', 'canvas-undo', 'canvas-redo', 'canvas-redesign', 'canvas-export-standard', 'canvas-export-hd']) {
            await expect(toolbar.locator(`[data-testid="${testId}"]`)).toBeVisible()
        }
        for (const testId of ['canvas-templates', 'canvas-series', 'canvas-remove-background']) {
            await expect(toolbar.locator(`[data-testid="${testId}"]`)).toHaveCount(0)
        }
    })
})

test.describe('Canvas APIs', () => {
    test.afterEach(async ({ page }) => {
        for (const id of createdProjectIds.splice(0)) {
            await page.request.delete(`/api/projects/${id}`)
        }
    })

    test('image proxy serves own versions and 404s unknown ones', async ({ page }) => {
        await signIn(page)
        const { projectId, images } = await createProject(page.request)

        const ok = await page.request.get(`/api/projects/${projectId}/versions/${images[0].versionId}/image`)
        expect(ok.status()).toBe(200)
        expect(ok.headers()['content-type']).toMatch(/^image\//)
        expect(ok.headers()['cache-control']).toContain('immutable')
        expect(ok.headers()['content-disposition']).toBeUndefined()

        const missing = await page.request.get(`/api/projects/${projectId}/versions/not-a-version/image`)
        expect(missing.status()).toBe(404)

        const foreignProject = await page.request.get(
            `/api/projects/${MISSING_PROJECT_ID}/versions/${images[0].versionId}/image`
        )
        expect(foreignProject.status()).toBe(404)
    })

    test('HD export charge is 401 unauthenticated and 404 for a missing project', async ({ page, request }) => {
        // The `request` fixture has its own cookie jar, so no session is attached.
        const anonymous = await request.post(`/api/projects/${MISSING_PROJECT_ID}/canvas/hd-export`)
        expect(anonymous.status()).toBe(401)

        await signIn(page)
        const missing = await page.request.post(`/api/projects/${MISSING_PROJECT_ID}/canvas/hd-export`)
        expect(missing.status()).toBe(404)
    })

    test('remove background is 503 (not available) for an own completed version', async ({ page }) => {
        await signIn(page)
        const { projectId, images } = await createProject(page.request)

        const response = await page.request.post(`/api/projects/${projectId}/canvas/remove-background`, {
            data: { versionId: images[0].versionId },
        })
        expect(response.status()).toBe(503)
        expect((await response.json()).error).toBe('Background removal is not available yet')

        const unknownVersion = await page.request.post(`/api/projects/${projectId}/canvas/remove-background`, {
            data: { versionId: 'not-a-version' },
        })
        expect(unknownVersion.status()).toBe(404)
    })
})
