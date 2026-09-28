import { expect, test } from '@playwright/test'
import path from 'node:path'
import { signIn } from '../support/auth'

const fixture = path.resolve(process.cwd(), 'tests/e2e/fixtures/editor-upload.png')

test.describe('Collage', () => {
    test('redirects to auth when signed out', async ({ page }) => {
        await page.goto('/collage')
        await expect(page).toHaveURL(/\/auth/)
    })

    test('submit stays disabled with fewer than two photos', async ({ page }) => {
        await signIn(page)
        await page.goto('/collage')

        await page.locator('[data-testid="collage-dropzone"] input[type="file"]').setInputFiles(fixture)
        await page.locator('[data-testid="collage-prompt"]').fill('Blend these into one poster')

        await expect(page.locator('[data-testid="collage-submit"]')).toBeDisabled()
    })

    test('two photos and a prompt create a project and open it in the editor', async ({ page }) => {
        await signIn(page)
        await page.goto('/collage')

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

        await page.waitForURL(`**/editor/${projectId}`)
        await expect(page.locator('[data-testid="editor-workspace"]')).toBeVisible()

        await page.unroute('**/api/projects/collage')
        await page.unroute(`**/api/projects/${projectId}`)
    })

    test('a 400 Insufficient credits response surfaces as an error toast', async ({ page }) => {
        await signIn(page)
        await page.goto('/collage')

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
