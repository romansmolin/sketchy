import { expect, test, type APIRequestContext, type Page, type Route } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { signIn } from '../support/auth'
import { mockCanvasApi } from '../support/canvas-api-mock'

const fixture = path.resolve(process.cwd(), 'tests/e2e/fixtures/editor-upload.png')

interface ProjectImage {
    versionId: string
    url: string
}

interface StoredElement {
    id: string
    type: 'image' | 'text'
    text?: string
}

interface StoredDocument {
    version: 1
    width: number
    height: number
    background: { type: 'transparent' } | { type: 'solid'; color: string }
    elements: StoredElement[]
}

interface RedesignRequestBody {
    requestId: string
    document: StoredDocument
    instruction?: string
    preview: { mimeType: string; data: string }
}

const VARIANT_BACKGROUNDS = ['#101010', '#f5f1ea', '#1d3557']

/** Projects created by the current test; removed in afterEach even when an assertion fails. */
const createdProjectIds: string[] = []

async function createProject(request: APIRequestContext): Promise<{ projectId: string; images: ProjectImage[] }> {
    const response = await request.post('/api/projects', {
        multipart: {
            file: { name: 'editor-upload.png', mimeType: 'image/png', buffer: fs.readFileSync(fixture) },
        },
    })
    expect(response.status()).toBe(201)
    const { project } = (await response.json()) as { project: { id: string } }
    createdProjectIds.push(project.id)

    const detail = await request.get(`/api/projects/${project.id}`)
    const { versions } = (await detail.json()) as {
        versions: { id: string; status: string; imageUrl: string | null }[]
    }
    const images = versions
        .filter((version) => version.status === 'completed' && version.imageUrl)
        .map((version) => ({ versionId: version.id, url: version.imageUrl as string }))
    return { projectId: project.id, images }
}

/** Three variants derived from the submitted document: new background + an extra headline. */
function variantsFor(document: StoredDocument) {
    return VARIANT_BACKGROUNDS.map((color, index) => ({
        id: `variant-${index + 1}`,
        title: ['Clean', 'Bold', 'Editorial'][index],
        description: 'Test variant',
        document: {
            ...document,
            background: { type: 'solid', color },
            elements: [
                ...document.elements,
                {
                    id: `headline-${index}`,
                    type: 'text',
                    x: 40,
                    y: 40,
                    width: Math.round(document.width * 0.6),
                    height: 60,
                    rotation: 0,
                    opacity: 1,
                    text: `Redesign ${index + 1}`,
                    fontFamily: 'serif',
                    fontSize: 48,
                    fontWeight: 700,
                    align: 'left',
                    fill: '#ffffff',
                    lineHeight: 1.2,
                },
            ],
        },
    }))
}

/**
 * Mocks the paid redesign endpoint. Responses wait for `release()` so the
 * loading state can be asserted.
 */
async function mockRedesignApi(page: Page, projectId: string) {
    const requests: RedesignRequestBody[] = []
    let release: () => void = () => {}
    let gate = Promise.resolve()

    await page.route(`**/api/projects/${projectId}/canvas/redesign`, async (route: Route) => {
        const body = route.request().postDataJSON() as RedesignRequestBody
        requests.push(body)
        await gate
        await route.fulfill({ json: { runId: `run-${requests.length}`, variants: variantsFor(body.document) } })
    })

    return {
        requests,
        hold() {
            gate = new Promise((resolve) => {
                release = resolve
            })
        },
        release: () => release(),
    }
}

async function openCanvas(page: Page) {
    await signIn(page)
    const { projectId, images } = await createProject(page.request)
    const canvas = await mockCanvasApi<StoredDocument>(page, projectId, images)
    const redesign = await mockRedesignApi(page, projectId)
    await page.goto(`/editor/${projectId}/canvas`)
    await expect(editorStage(page)).toHaveAttribute('data-element-count', '1')
    return { projectId, canvas, redesign }
}

/** The editor's own stage (the redesign panel renders more stages for previews). */
const editorStage = (page: Page) => page.locator('[data-testid="canvas-workspace"] [data-testid="canvas-stage"]')
const panel = (page: Page) => page.locator('[data-testid="canvas-redesign-panel"]')

test.describe('Canvas AI redesign', () => {
    test.afterEach(async ({ page }) => {
        for (const id of createdProjectIds.splice(0)) {
            await page.request.delete(`/api/projects/${id}`)
        }
    })

    test('generates variants, applies one and undoes back to the original', async ({ page }) => {
        const { canvas, redesign } = await openCanvas(page)

        await page.locator('[data-testid="canvas-redesign"]').click()
        await expect(panel(page)).toBeVisible()
        await expect(page.locator('[data-testid="canvas-redesign-cost"]')).toContainText('30 credits')

        await page.locator('[data-testid="canvas-redesign-instruction"]').fill('Make it more premium')
        redesign.hold()
        await page.locator('[data-testid="canvas-redesign-generate"]').click()

        await expect(page.locator('[data-testid="canvas-redesign-loading"]')).toBeVisible()
        await expect.poll(() => redesign.requests.length).toBe(1)
        const [request] = redesign.requests
        expect(request.instruction).toBe('Make it more premium')
        expect(request.preview.mimeType).toBe('image/png')
        expect(request.preview.data.length).toBeGreaterThan(0)
        expect(request.document.elements).toHaveLength(1)
        redesign.release()

        await expect(page.locator('[data-testid="canvas-redesign-original"]')).toBeVisible()
        for (const index of [0, 1, 2]) {
            await expect(page.locator(`[data-testid="canvas-redesign-variant-${index}"]`)).toBeVisible()
        }
        // The working canvas is unchanged until Apply.
        await expect(editorStage(page)).toHaveAttribute('data-element-count', '1')

        const second = page.locator('[data-testid="canvas-redesign-variant-1"]')
        await second.click()
        await expect(second).toHaveAttribute('aria-pressed', 'true')

        await page.locator('[data-testid="canvas-redesign-apply"]').click()
        await expect(panel(page)).toBeHidden()
        await expect(editorStage(page)).toHaveAttribute('data-element-count', '2')
        await expect
            .poll(() => {
                const saved = canvas.lastSaved()
                return saved?.background.type === 'solid' ? saved.background.color : null
            })
            .toBe(VARIANT_BACKGROUNDS[1])

        await page.keyboard.press('ControlOrMeta+z')
        await expect(editorStage(page)).toHaveAttribute('data-element-count', '1')
        await expect.poll(() => canvas.lastSaved()?.elements.length ?? null).toBe(1)

        await page.keyboard.press('ControlOrMeta+Shift+z')
        await expect(editorStage(page)).toHaveAttribute('data-element-count', '2')
    })

    test('regenerate sends a new paid request with a new request id', async ({ page }) => {
        const { redesign } = await openCanvas(page)

        await page.locator('[data-testid="canvas-redesign"]').click()
        await page.locator('[data-testid="canvas-redesign-generate"]').click()
        await expect(page.locator('[data-testid="canvas-redesign-variant-0"]')).toBeVisible()

        const regenerate = page.locator('[data-testid="canvas-redesign-regenerate"]')
        await expect(regenerate).toContainText('30 credits')
        await regenerate.click()

        await expect.poll(() => redesign.requests.length).toBe(2)
        expect(redesign.requests[1].requestId).not.toBe(redesign.requests[0].requestId)
        await expect(page.locator('[data-testid="canvas-redesign-variant-0"]')).toBeVisible()
    })

    test('insufficient credits shows the buy-credits modal and keeps the canvas', async ({ page }) => {
        const { projectId } = await openCanvas(page)
        await page.route(`**/api/projects/${projectId}/canvas/redesign`, (route) =>
            route.fulfill({ status: 400, json: { error: 'Insufficient credits' } })
        )

        await page.locator('[data-testid="canvas-redesign"]').click()
        await page.locator('[data-testid="canvas-redesign-generate"]').click()

        await expect(page.locator('[data-testid="canvas-insufficient-modal"]')).toBeVisible()
        await expect(editorStage(page)).toHaveAttribute('data-element-count', '1')
    })

    test('an AI failure is shown without changing the canvas', async ({ page }) => {
        const { projectId } = await openCanvas(page)
        await page.route(`**/api/projects/${projectId}/canvas/redesign`, (route) =>
            route.fulfill({
                status: 502,
                json: { error: 'Could not create enough valid designs. You were not charged.' },
            })
        )

        await page.locator('[data-testid="canvas-redesign"]').click()
        await page.locator('[data-testid="canvas-redesign-generate"]').click()

        await expect(page.locator('[data-testid="canvas-redesign-error"]')).toContainText('You were not charged')
        await expect(page.locator('[data-testid="canvas-redesign-retry"]')).toHaveCount(0)
        await expect(editorStage(page)).toHaveAttribute('data-element-count', '1')
    })

    test('toolbar undo and redo revert adding text', async ({ page }) => {
        await openCanvas(page)

        const undo = page.locator('[data-testid="canvas-undo"]')
        const redo = page.locator('[data-testid="canvas-redo"]')
        await expect(undo).toBeDisabled()

        await page.locator('[data-testid="canvas-add-text"]').click()
        await expect(editorStage(page)).toHaveAttribute('data-element-count', '2')

        await undo.click()
        await expect(editorStage(page)).toHaveAttribute('data-element-count', '1')
        await expect(redo).toBeEnabled()

        await redo.click()
        await expect(editorStage(page)).toHaveAttribute('data-element-count', '2')
    })
})
