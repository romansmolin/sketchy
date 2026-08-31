import { expect, test } from '@playwright/test'
import { signIn } from '../support/auth'

test.describe('Credit purchase amounts', () => {
    test.beforeEach(async ({ page }) => {
        await signIn(page)
    })

    test('offers €10 / €30 / €50 packs and reflects the selected pack in the summary', async ({
        page,
    }) => {
        await page.goto('/wallet')

        await expect(page.locator('[data-testid="preset-500"]')).toContainText('€10.00')
        await expect(page.locator('[data-testid="preset-500"]')).toContainText('500 credits')
        await expect(page.locator('[data-testid="preset-1500"]')).toContainText('€30.00')
        await expect(page.locator('[data-testid="preset-2500"]')).toContainText('€50.00')

        await page.locator('[data-testid="preset-1500"]').click()

        await expect(page.locator('[data-testid="summary-credits"]')).toHaveText('1500')
        await expect(page.locator('[data-testid="summary-amount"]')).toHaveText('€30.00')
        await expect(page.locator('[data-testid="buy-credits-button"]')).toBeEnabled()
    })

    test('shows floored credits for a custom amount with cents', async ({ page }) => {
        await page.goto('/wallet')

        await page.locator('input[type="number"]').fill('12.34')

        await expect(page.locator('[data-testid="custom-credits-preview"]')).toHaveText(
            "You'll get 617 credits (€12.34)",
        )
        await expect(page.locator('[data-testid="summary-credits"]')).toHaveText('617')
        await expect(page.locator('[data-testid="buy-credits-button"]')).toBeEnabled()
    })

    test('rejects a custom amount below €10', async ({ page }) => {
        await page.goto('/wallet')

        await page.locator('input[type="number"]').fill('5')

        await expect(page.locator('[data-testid="custom-amount-error"]')).toHaveText(
            'Minimum amount is €10',
        )
        await expect(page.locator('[data-testid="custom-credits-preview"]')).toHaveText(
            'Enter an amount to see credits',
        )
        await expect(page.locator('[data-testid="buy-credits-button"]')).toBeDisabled()
    })
})
