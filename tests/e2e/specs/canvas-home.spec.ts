import { expect, test } from '@playwright/test'
import path from 'node:path'
import { signIn } from '../support/auth'

const fixture = path.resolve(process.cwd(), 'tests/e2e/fixtures/editor-upload.png')
const createdProjectIds: string[] = []
const projectIdFromUrl = (url: string) => new URL(url).pathname.split('/')[2]

test.describe('Canvas home', () => {
    test.afterEach(async ({ page }) => {
        for (const id of createdProjectIds.splice(0)) await page.request.delete(`/api/projects/${id}`)
    })

    test('the empty editor reshapes its artboard to the chosen format', async ({ page }) => {
        await signIn(page)
        await page.goto('/canvas')

        const artboard = page.locator('[data-testid="editor-upload-dropzone"]')
        await expect(artboard).toBeVisible()
        await expect(page.locator('[data-testid="sessions-panel"]')).toContainText('Your designs')

        await page.locator('[data-testid="canvas-format-instagram-story"]').click()
        await expect(page.locator('[data-testid="canvas-format-instagram-story"]')).toHaveAttribute('aria-checked', 'true')
        await expect(page.locator('[data-testid="canvas-home-format"]')).toContainText('1080 × 1920')
        const story = (await artboard.boundingBox())!
        expect(story.height / story.width).toBeCloseTo(1920 / 1080, 1)

        await page.locator('[data-testid="canvas-format-linkedin-post"]').click()
        const wide = (await artboard.boundingBox())!
        expect(wide.width / wide.height).toBeCloseTo(1200 / 627, 1)
    })

    test('a photo dropped on the artboard opens the editor in that format', async ({ page }) => {
        await signIn(page)
        await page.goto('/canvas')
        await page.locator('[data-testid="canvas-format-instagram-story"]').click()
        await page.locator('[data-testid="editor-upload-dropzone"] input[type="file"]').setInputFiles(fixture)

        await page.waitForURL(/\/editor\/[\w-]+\/canvas/)
        createdProjectIds.push(projectIdFromUrl(page.url()))
        await expect(page.locator('[data-testid="canvas-artboard-width"]')).toHaveText('1080 px')
        await expect(page.locator('[data-testid="canvas-artboard-height"]')).toHaveText('1920 px')
        await expect(page).not.toHaveURL(/format=/)
    })

    test('everything fits one screen', async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 })
        await signIn(page)
        await page.goto('/canvas')
        await expect(page.locator('[data-testid="editor-upload-dropzone"]')).toBeVisible()
        const overflow = await page.evaluate(() => ({
            x: document.documentElement.scrollWidth - window.innerWidth,
            y: document.documentElement.scrollHeight - window.innerHeight,
        }))
        expect(overflow).toEqual({ x: 0, y: 0 })
    })

    test('"New design" on the home asks for a photo instead of doing nothing', async ({ page }) => {
        await signIn(page)
        await page.goto('/canvas')
        const chooser = page.waitForEvent('filechooser', { timeout: 5000 })
        await page.locator('[data-testid="sessions-panel"] [data-testid="sessions-new-chat"]').click()
        await chooser
        await expect(page).toHaveURL(/\/canvas$/)
    })

    test('says what designing costs', async ({ page }) => {
        await signIn(page)
        await page.goto('/canvas')
        await expect(page.locator('[data-testid="canvas-home-pricing"]')).toHaveText('Free to create · HD export ⚡ 5')
    })
})
