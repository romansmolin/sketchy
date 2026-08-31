import { expect, test } from '@playwright/test'
import { signIn } from '../support/auth'

test.describe('Credit purchase consent', () => {
    test('requires consent before proceeding to checkout', async ({ page }) => {
        await signIn(page)
        await page.goto('/wallet')

        await page.locator('[data-testid="buy-credits-button"]').click()

        const modal = page.locator('[data-testid="credits-consent-modal"]')
        await expect(modal).toBeVisible()

        const confirmButton = page.locator('[data-testid="credits-consent-confirm"]')
        await expect(confirmButton).toBeDisabled()

        await page.locator('[data-testid="credits-consent-checkbox"]').check()
        await expect(confirmButton).toBeEnabled()

        await page.locator('[data-testid="credits-consent-cancel"]').click()
        await expect(modal).not.toBeVisible()
    })
})
