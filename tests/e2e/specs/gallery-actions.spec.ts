import { expect, test } from '@playwright/test'
import { signIn } from '../support/auth'

test.describe('Gallery actions', () => {
    test.beforeEach(async ({ page }) => {
        await signIn(page)
        await page.goto('/gallery')
    })

    test('cards expose a working download link', async ({ page }) => {
        const firstCard = page.locator('[data-testid="gallery-card"]').first()
        await expect(firstCard).toBeVisible()

        const href = await firstCard
            .locator('[data-testid="gallery-download"]')
            .getAttribute('href')
        expect(href).toMatch(/^\/api\/generations\/[\w-]+\/download$/)

        const response = await page.request.get(href!)
        expect(response.status()).toBe(200)
        expect(response.headers()['content-disposition']).toContain('attachment')
    })

    test('delete asks for confirmation and can be cancelled', async ({ page }) => {
        const firstCard = page.locator('[data-testid="gallery-card"]').first()
        await expect(firstCard).toBeVisible()
        const countBefore = await page.locator('[data-testid="gallery-card"]').count()

        await firstCard.locator('[data-testid="gallery-delete"]').click()
        await expect(firstCard.locator('[data-testid="gallery-delete-confirm"]')).toBeVisible()

        await firstCard.locator('[data-testid="gallery-delete-cancel"]').click()
        await expect(
            firstCard.locator('[data-testid="gallery-delete-confirm"]'),
        ).toHaveCount(0)
        await expect(page.locator('[data-testid="gallery-card"]')).toHaveCount(countBefore)
    })
})
