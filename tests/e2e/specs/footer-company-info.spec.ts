import { expect, test } from '@playwright/test'

test.describe('Footer company info', () => {
    test('shows the company info column', async ({ page }) => {
        await page.goto('/')

        const companyInfo = page.locator('[data-testid="footer-company-info"]')
        await expect(companyInfo).toBeVisible()
        await expect(companyInfo).toContainText('SYNEXGEN Sp. z.o.o')
        await expect(companyInfo).toContainText('ALEJA JANA PAWŁA II, nr 27, lok.')
        await expect(companyInfo).toContainText('WARSZAWA, 00-867, POLSKA')
    })

    test('includes the KRS registration number', async ({ page }) => {
        await page.goto('/')

        const companyInfo = page.locator('[data-testid="footer-company-info"]')
        await expect(companyInfo).toContainText('KRS: 0001185091')
    })
})
