import { expect, test, type Page } from '@playwright/test'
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
    templateId?: string
    background: { type: 'transparent' } | { type: 'solid'; color: string }
    elements: Array<{ id: string; type: 'image' | 'text'; text?: string; slot?: string }>
}

async function createProject(page: Page) {
    const response = await page.request.post('/api/projects', {
        multipart: { file: { name: 'editor-upload.png', mimeType: 'image/png', buffer: fs.readFileSync(fixture) } },
    })
    expect(response.status()).toBe(201)
    const { project } = (await response.json()) as { project: { id: string } }
    createdProjectIds.push(project.id)
    const detail = (await (await page.request.get(`/api/projects/${project.id}`)).json()) as {
        versions: { id: string; status: string; imageUrl: string | null }[]
    }
    const images = detail.versions
        .filter((version) => version.status === 'completed' && version.imageUrl)
        .map((version) => ({ versionId: version.id, url: version.imageUrl as string }))
    return { projectId: project.id, images }
}

const slotText = (doc: StoredDocument | null, slot: string) => doc?.elements.find((element) => element.slot === slot)?.text

test.describe('Social tools', () => {
    test.afterEach(async ({ page }) => {
        for (const id of createdProjectIds.splice(0)) await page.request.delete(`/api/projects/${id}`)
    })

    test('meme: pick a photo, type captions, reload and open in the editor', async ({ page }) => {
        await signIn(page)
        const { projectId, images } = await createProject(page)
        const canvas = await mockCanvasApi<StoredDocument>(page, projectId, images)
        const posts: string[] = []
        page.on('request', (request) => {
            if (request.method() === 'POST' && request.url().endsWith(`/api/projects/${projectId}/canvases`)) posts.push(request.url())
        })

        await page.locator('[data-testid="nav-tool-meme"]').click()
        const card = page.locator(`[data-testid="editor-session"] a[href$="${projectId}/chat"]`)
        // Double click must still create exactly one canvas.
        await card.dblclick()
        await page.waitForURL(new RegExp(`/tools/meme/${projectId}\\?canvas=canvas-1`))
        expect(posts).toHaveLength(1)
        // Every action shows its price; the balance is in the header.
        await expect(page.locator('[data-testid="balance-chip"]')).toBeVisible()
        const summaries = page.locator('[data-testid="tool-actions"] [data-testid="price-summary"]')
        await expect(summaries.nth(0)).toHaveAttribute('data-state', 'free')
        await expect(summaries.nth(0)).toContainText('Download PNG · Free')
        await expect(summaries.nth(1)).toContainText('HD export · ⚡ 5')
        expect(canvas.canvases[0].document?.templateId).toBe('meme-classic')

        await page.locator('[data-testid="social-tool-field-top-text"]').fill('When the build passes')
        await page.locator('[data-testid="social-tool-field-bottom-text"]').fill('On the first try')
        await expect.poll(() => slotText(canvas.lastSaveOf('canvas-1'), 'bottom-text')).toBe('On the first try')

        await page.reload()
        await expect(page.locator('[data-testid="social-tool-field-top-text"]')).toHaveValue('When the build passes')

        // Type and leave at once: the pending save still reaches the editor.
        await page.locator('[data-testid="social-tool-field-top-text"]').fill('Fresh caption')
        await page.locator('[data-testid="social-tool-open-editor"]').click()
        await page.waitForURL(new RegExp(`/editor/${projectId}/canvas\\?canvas=canvas-1`))
        await expect.poll(() => slotText(canvas.lastSaveOf('canvas-1'), 'top-text')).toBe('Fresh caption')
    })

    test('a design not made with the tool shows the guard', async ({ page }) => {
        await signIn(page)
        const { projectId, images } = await createProject(page)
        const canvas = await mockCanvasApi<StoredDocument>(page, projectId, images)
        const plain = canvas.addCanvas('Main', {
            version: 1,
            width: 1080,
            height: 1080,
            background: { type: 'solid', color: '#ffffff' },
            elements: [],
        })
        await page.goto(`/tools/meme/${projectId}?canvas=${plain.id}`)
        await expect(page.locator('[data-testid="social-tool-foreign"]')).toBeVisible()
    })

    test('an unknown tool is a 404', async ({ page }) => {
        await signIn(page)
        const response = await page.goto('/tools/nope')
        expect(response?.status()).toBe(404)
    })
})
