import { expect, test } from '@playwright/test'
import { signIn } from '../support/auth'

test.describe('Credit purchase amounts', () => {
    test('accepts a fractional purchase above 50,000 credits', async ({ page }) => {
        await page.route('**/api/credits/purchase', async (route) => {
            const body = route.request().postDataJSON()
            expect(body).toMatchObject({ credits: 50000.1, currency: 'GBP', expectedAmountCents: 50000 })
            await route.fulfill({ json: { redirectUrl: 'https://example.test/checkout' } })
        })
        await signIn(page)
        await page.goto('/wallet')
        await page.getByLabel('Custom credits').fill('50000.1')
        await expect(page.getByText('50,000.1', { exact: true })).toBeVisible()
        await page.getByRole('button', { name: 'Buy credits', exact: true }).click()
        const dialog = page.getByRole('dialog', { name: 'Confirm consent' })
        await dialog.getByRole('checkbox').check()
        await dialog.getByRole('button', { name: 'Continue to checkout' }).click()
        await expect(page.getByTitle('Secure Processor checkout')).toBeVisible()
    })
})
