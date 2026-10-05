import { expect, test, type Page } from '@playwright/test'
import path from 'node:path'
import { signIn } from '../support/auth'

const fixture = path.resolve(process.cwd(), 'tests/e2e/fixtures/editor-upload.png')

test.describe('Collage', () => {
    test('redirects to auth when signed out', async ({ page }) => {
        await page.goto('/collage')
        await expect(page).toHaveURL(/\/auth/)
    })

    test('shows the price of each mode: layouts are free, AI blend costs credits', async ({ page }) => {
        await page.route('**/api/credits/balance', (route) => route.fulfill({ json: { balance: 0 } }))
        await signIn(page)
        await page.goto('/collage')

        const summary = page.locator('[data-testid="tool-actions"] [data-testid="price-summary"]')
        await expect(page.locator('[data-testid="balance-chip"]')).toContainText('0')
        await expect(summary).toHaveAttribute('data-state', 'free')
        await expect(summary).toContainText('Download collage · Free')

        await page.locator('[data-testid="collage-preset-ai-blend"]').click()
        await expect(summary).toContainText('AI collage · ⚡ 15')
        await expect(summary).toHaveAttribute('data-state', 'insufficient')
    })

    test('submit stays disabled with fewer than two photos', async ({ page }) => {
        await signIn(page)
        await page.goto('/collage')
        await page.locator('[data-testid="collage-preset-ai-blend"]').click()

        await page.locator('[data-testid="collage-dropzone"] input[type="file"]').setInputFiles(fixture)
        await page.locator('[data-testid="collage-prompt"]').fill('Blend these into one poster')

        await expect(page.locator('[data-testid="collage-submit"]')).toBeDisabled()
    })

    test('two photos and a prompt create a project and open it in the editor', async ({ page }) => {
        await signIn(page)
        await page.goto('/collage')
        await page.locator('[data-testid="collage-preset-ai-blend"]').click()

        const projectId = 'e2e-collage-project'
        const pixel =
            'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
        const version = {
            id: 'e2e-collage-version',
            projectId,
            parentVersionId: null,
            prompt: 'Blend these into one cozy poster',
            status: 'completed',
            imageUrl: pixel,
            errorMessage: null,
            assistantNote: null,
            costCredits: 15,
            createdAt: new Date().toISOString(),
        }
        const project = {
            id: projectId,
            name: 'Collage',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        }

        // The collage endpoint calls Gemini for real; stub it at the route
        // boundary per this repo's AI-testing rule instead of spending real
        // credits/API calls in E2E.
        await page.route('**/api/projects/collage', (route) =>
            route.fulfill({
                status: 201,
                contentType: 'application/json',
                body: JSON.stringify({ project, version }),
            }),
        )
        await page.route(`**/api/projects/${projectId}`, (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({ project, versions: [version] }),
            }),
        )

        await page
            .locator('[data-testid="collage-dropzone"] input[type="file"]')
            .setInputFiles([fixture, fixture])
        await expect(page.locator('[data-testid="collage-file-item"]')).toHaveCount(2)

        await page.locator('[data-testid="collage-prompt"]').fill('Blend these into one cozy poster')
        await expect(page.locator('[data-testid="collage-submit"]')).toBeEnabled()
        await page.locator('[data-testid="collage-submit"]').click()

        await page.waitForURL(`**/editor/${projectId}/chat`)
        await expect(page.locator('[data-testid="editor-workspace"]')).toBeVisible()

        await page.unroute('**/api/projects/collage')
        await page.unroute(`**/api/projects/${projectId}`)
    })

    test('a 400 Insufficient credits response surfaces as an error toast', async ({ page }) => {
        await signIn(page)
        await page.goto('/collage')
        await page.locator('[data-testid="collage-preset-ai-blend"]').click()

        await page.route('**/api/projects/collage', (route) =>
            route.fulfill({
                status: 400,
                contentType: 'application/json',
                body: JSON.stringify({ error: 'Insufficient credits' }),
            }),
        )

        await page
            .locator('[data-testid="collage-dropzone"] input[type="file"]')
            .setInputFiles([fixture, fixture])
        await page.locator('[data-testid="collage-prompt"]').fill('Blend these into one cozy poster')
        await page.locator('[data-testid="collage-submit"]').click()

        await expect(page.getByText('Insufficient credits')).toBeVisible()
        await expect(page).toHaveURL(/\/collage/)

        await page.unroute('**/api/projects/collage')
    })
})

test.describe('Collage presets', () => {
    const fileInput = (page: Page) => page.locator('[data-testid="collage-dropzone"] input[type="file"]')
    const slot = (page: Page, index: number) => page.locator(`[data-testid="collage-slot-${index}"]`)
    const filledSlots = (page: Page) => page.locator('[data-testid^="collage-slot-"][data-filled="true"]')
    const emptySlots = (page: Page) => page.locator('[data-testid^="collage-slot-"][data-filled="false"]')
    const slotImageSrc = (page: Page, index: number) => slot(page, index).locator('img').getAttribute('src')

    test.beforeEach(async ({ page }) => {
        await signIn(page)
        await page.goto('/collage')
    })

    test('shows every preset with the default one active and empty placeholder slots', async ({ page }) => {
        for (const id of ['split-vertical', 'split-horizontal', 'feature-left-2', 'columns-3', 'grid-2x2', 'ai-blend']) {
            await expect(page.locator(`[data-testid="collage-preset-${id}"]`)).toBeVisible()
        }
        await expect(page.locator('[data-testid="collage-preset-grid-2x2"]')).toHaveAttribute('aria-pressed', 'true')
        await expect(page.locator('[data-testid="collage-sheet"]')).toHaveAttribute('data-preset', 'grid-2x2')
        await expect(emptySlots(page)).toHaveCount(4)
        await expect(page.locator('[data-testid="collage-download"]')).toBeDisabled()
    })

    test('selecting a preset updates the sheet immediately and marks it active', async ({ page }) => {
        const threeColumns = page.locator('[data-testid="collage-preset-columns-3"]')
        await threeColumns.click()

        await expect(threeColumns).toHaveAttribute('aria-pressed', 'true')
        await expect(page.locator('[data-testid="collage-preset-grid-2x2"]')).toHaveAttribute('aria-pressed', 'false')
        await expect(page.locator('[data-testid="collage-sheet"]')).toHaveAttribute('data-preset', 'columns-3')
        await expect(emptySlots(page)).toHaveCount(3)
    })

    test('keeps photos when switching to fewer slots and restores them when switching back', async ({ page }) => {
        await fileInput(page).setInputFiles([fixture, fixture, fixture, fixture])
        await expect(filledSlots(page)).toHaveCount(4)
        const firstBefore = await slotImageSrc(page, 0)
        const thirdBefore = await slotImageSrc(page, 2)

        await page.locator('[data-testid="collage-preset-split-vertical"]').click()
        await expect(filledSlots(page)).toHaveCount(2)
        await expect(page.locator('[data-testid="collage-tray-item"]')).toHaveCount(2)
        expect(await slotImageSrc(page, 0)).toBe(firstBefore)

        await page.locator('[data-testid="collage-preset-grid-2x2"]').click()
        await expect(filledSlots(page)).toHaveCount(4)
        await expect(page.locator('[data-testid="collage-tray"]')).toHaveCount(0)
        expect(await slotImageSrc(page, 0)).toBe(firstBefore)
        expect(await slotImageSrc(page, 2)).toBe(thirdBefore)
    })

    test('leaves extra slots empty when switching to more slots', async ({ page }) => {
        await page.locator('[data-testid="collage-preset-split-vertical"]').click()
        await fileInput(page).setInputFiles([fixture, fixture])
        await expect(filledSlots(page)).toHaveCount(2)

        await page.locator('[data-testid="collage-preset-grid-2x2"]').click()
        await expect(filledSlots(page)).toHaveCount(2)
        await expect(emptySlots(page)).toHaveCount(2)
        await expect(page.locator('[data-testid="collage-download-hint"]')).toContainText('Fill 2 more slots')
    })

    test('an empty slot opens the picker and receives the chosen photo', async ({ page }) => {
        const chooser = page.waitForEvent('filechooser')
        await slot(page, 3).click()
        await (await chooser).setFiles(fixture)

        await expect(slot(page, 3)).toHaveAttribute('data-filled', 'true')
        await expect(filledSlots(page)).toHaveCount(1)
    })

    test('taking a photo out and placing it again, then downloading the full collage', async ({ page }) => {
        await page.locator('[data-testid="collage-preset-split-vertical"]').click()
        await fileInput(page).setInputFiles([fixture, fixture])
        await expect(filledSlots(page)).toHaveCount(2)

        await slot(page, 1).getByRole('button', { name: /Take .* out of the layout/ }).click()
        await expect(slot(page, 1)).toHaveAttribute('data-filled', 'false')
        await expect(page.locator('[data-testid="collage-tray-item"]')).toHaveCount(1)
        await expect(page.locator('[data-testid="collage-download"]')).toBeDisabled()

        await page.locator('[data-testid="collage-tray-item"]').getByRole('button', { name: /Place/ }).click()
        await expect(filledSlots(page)).toHaveCount(2)

        const download = page.waitForEvent('download')
        await page.locator('[data-testid="collage-download"]').click()
        expect((await download).suggestedFilename()).toBe('collage.jpg')
    })

    test('AI blend keeps the uploaded photos and the layout comes back afterwards', async ({ page }) => {
        await fileInput(page).setInputFiles([fixture, fixture, fixture])
        await expect(filledSlots(page)).toHaveCount(3)

        await page.locator('[data-testid="collage-preset-ai-blend"]').click()
        await expect(page.locator('[data-testid="collage-sheet"]')).toHaveCount(0)
        await expect(page.locator('[data-testid="collage-file-item"]')).toHaveCount(3)

        await page.locator('[data-testid="collage-preset-grid-2x2"]').click()
        await expect(filledSlots(page)).toHaveCount(3)
    })
})
