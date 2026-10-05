import { expect, test, type Page, type Route } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { signIn } from '../support/auth'
import { mockCanvasApi } from '../support/canvas-api-mock'

const fixture = path.resolve(process.cwd(), 'tests/e2e/fixtures/editor-upload.png')
const createdProjectIds: string[] = []

interface StoredDocument {
    version: 1
    width: number
    height: number
    background: { type: 'solid'; color: string }
    elements: Array<{ id: string; type: 'image' | 'text'; text?: string }>
}
interface SeriesBody {
    requestId: string
    sourceVersionId: string
    presetIds: string[]
    templateId?: string | null
    texts?: { headline?: string }
}

const SIZES: Record<string, [string, number, number]> = {
    'instagram-post': ['Instagram Post', 1080, 1080],
    'instagram-story': ['Instagram Story / Reel', 1080, 1920],
    'linkedin-post': ['LinkedIn Post', 1200, 627],
    'x-post': ['X Post', 1600, 900],
}

async function openFormats(page: Page) {
    await signIn(page)
    const response = await page.request.post('/api/projects', {
        multipart: { file: { name: 'editor-upload.png', mimeType: 'image/png', buffer: fs.readFileSync(fixture) } },
    })
    const { project } = (await response.json()) as { project: { id: string } }
    createdProjectIds.push(project.id)
    const detail = (await (await page.request.get(`/api/projects/${project.id}`)).json()) as {
        versions: { id: string; status: string; imageUrl: string | null }[]
    }
    const images = detail.versions
        .filter((version) => version.status === 'completed' && version.imageUrl)
        .map((version) => ({ versionId: version.id, url: version.imageUrl as string }))
    const canvas = await mockCanvasApi<StoredDocument>(page, project.id, images)
    const requests: SeriesBody[] = []
    await page.route(`**/api/projects/${project.id}/canvases/series`, async (route: Route) => {
        const body = route.request().postDataJSON() as SeriesBody
        requests.push(body)
        const created = body.presetIds.map((id) => {
            const [name, width, height] = SIZES[id]
            return canvas.addCanvas(name, {
                version: 1,
                width,
                height,
                background: { type: 'solid', color: '#ffffff' },
                elements: [{ id: `text-${id}`, type: 'text', text: body.texts?.headline ?? '' }],
            })
        })
        await route.fulfill({ status: 201, json: { runId: 'run-1', canvases: created } })
    })
    await page.goto(`/tools/formats/${project.id}`)
    await expect(page.locator('[data-testid="social-formats"]')).toBeVisible()
    return { projectId: project.id, canvas, requests }
}

test.describe('Social formats', () => {
    test.afterEach(async ({ page }) => {
        for (const id of createdProjectIds.splice(0)) await page.request.delete(`/api/projects/${id}`)
    })

    test('generates one creative per format and opens one in the editor', async ({ page }) => {
        const { projectId, canvas, requests } = await openFormats(page)

        const summary = page.locator('[data-testid="tool-actions"] [data-testid="price-summary"]')
        await expect(summary).toContainText('4 creatives · ⚡ 12')
        await page.locator('[data-testid="social-formats-format-instagram-post"]').uncheck()
        await page.locator('[data-testid="social-formats-format-linkedin-post"]').uncheck()
        await expect(summary).toContainText('2 creatives · ⚡ 6')
        await page.locator('[data-testid="social-formats-template"]').selectOption('banner-bold-overlay')
        await page.locator('[data-testid="social-formats-headline"]').fill('Autumn drop')
        await page.locator('[data-testid="social-formats-generate"]').click()

        await expect(page.locator('[data-testid="social-formats-result"]')).toHaveCount(2)
        expect(requests[0]).toMatchObject({
            presetIds: ['instagram-story', 'x-post'],
            templateId: 'banner-bold-overlay',
            texts: { headline: 'Autumn drop' },
        })

        await expect(page.locator('[data-testid="social-formats-ready"]')).toContainText('2 creatives ready')
        // Tiles line up: same height whatever the format, and their buttons are not clipped.
        const tiles = page.locator('[data-testid="social-formats-result"]')
        const [story, wide] = [await tiles.nth(0).boundingBox(), await tiles.nth(1).boundingBox()]
        expect(Math.round(story!.height)).toBe(Math.round(wide!.height))
        for (const button of await tiles.locator('a, button').all()) {
            const fits = await button.evaluate((el) => el.scrollWidth <= el.clientWidth)
            expect(fits).toBe(true)
        }

        const storyId = canvas.canvases[0].id
        await tiles.first().getByRole('link', { name: 'Edit', exact: true }).click()
        await page.waitForURL(new RegExp(`/editor/${projectId}/canvas\\?canvas=${storyId}`))
        await expect(page.locator('[data-testid="canvas-workspace"] [data-testid="canvas-stage"]').last()).toHaveAttribute(
            'data-element-count',
            '1'
        )
    })

    test('the headline field appears only with a template', async ({ page }) => {
        await openFormats(page)
        await expect(page.locator('[data-testid="social-formats-headline"]')).toHaveCount(0)
        await page.locator('[data-testid="social-formats-template"]').selectOption('meme-classic')
        await expect(page.locator('[data-testid="social-formats-headline"]')).toBeVisible()
        await expect(page.locator('[data-testid="social-formats-placeholder"]')).toHaveCount(4)
    })

    test('insufficient credits opens the buy-credits modal and creates nothing', async ({ page }) => {
        const { projectId, canvas } = await openFormats(page)
        await page.route(`**/api/projects/${projectId}/canvases/series`, (route) =>
            route.fulfill({ status: 400, json: { error: 'Insufficient credits' } })
        )
        await page.locator('[data-testid="social-formats-generate"]').click()
        await expect(page.locator('[data-testid="canvas-insufficient-modal"]')).toBeVisible()
        expect(canvas.canvases).toHaveLength(0)
    })

    test('too few credits shows the shortfall and a top-up link', async ({ page }) => {
        await page.route('**/api/credits/balance', (route) => route.fulfill({ json: { balance: 1 } }))
        await openFormats(page)
        const summary = page.locator('[data-testid="tool-actions"] [data-testid="price-summary"]')
        await expect(summary).toHaveAttribute('data-state', 'insufficient')
        await expect(summary).toContainText('need 11 more')
        await expect(summary.locator('[data-testid="price-top-up"]')).toHaveAttribute('href', '/wallet')
        // The server stays the gate: the button is still enabled.
        await expect(page.locator('[data-testid="social-formats-generate"]')).toBeEnabled()
    })
})
