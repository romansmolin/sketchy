import { expect, test } from '@playwright/test'
import { signIn } from '../support/auth'

test.describe('Wallet summary card', () => {
    test.beforeEach(async ({ page }) => {
        await signIn(page)
    })

    test('shows the balance hero with EUR equivalent and affordable edits', async ({ page }) => {
        await page.goto('/wallet')

        const balance = page.locator('[data-testid="wallet-balance"]')
        await expect(balance).toBeVisible()
        // Seeded user has a ~50,000 credit balance — assert thousands separators
        // are applied (exact value drifts as parallel specs spend credits).
        await expect(balance).toContainText(/\d{2},\d{3}/)

        await expect(page.locator('[data-testid="wallet-balance-eur"]')).toBeVisible()

        const edits = page.locator('[data-testid="wallet-balance-edits"]')
        await expect(edits).toBeVisible()
        await expect(edits).toContainText('edits')

        await expect(page.locator('[data-testid="wallet-purchased"]')).toBeVisible()
        await expect(page.locator('[data-testid="wallet-spent"]')).toBeVisible()

        // Seeded user has no pending credits and a large balance.
        await expect(page.locator('[data-testid="wallet-pending"]')).toHaveCount(0)
        await expect(page.locator('[data-testid="wallet-low-balance"]')).toHaveCount(0)
    })
})
