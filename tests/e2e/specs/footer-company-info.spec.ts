import { expect, test } from '@playwright/test'

test.describe('Footer company info', () => {
    test('shows the company info column', async ({ page }) => {
        await page.goto('/')

        const companyInfo = page.locator('[data-testid="footer-company-info"]')
        await expect(companyInfo).toBeVisible()
        await expect(companyInfo).toContainText('DIGIWEB SOLUTIONS LTD')
        await expect(companyInfo).toContainText('Company number: 16726411')
        await expect(companyInfo).toContainText('SUITE 6038')
        await expect(companyInfo).toContainText('128 ALDERSGATE STREET')
        await expect(companyInfo).toContainText('BARBICAN')
        await expect(companyInfo).toContainText('LONDON')
        await expect(companyInfo).toContainText('ENGLAND')
        await expect(companyInfo).toContainText('EC1A 4AE')
    })

    test('includes the company registration number', async ({ page }) => {
        await page.goto('/')

        const companyInfo = page.locator('[data-testid="footer-company-info"]')
        await expect(companyInfo).toContainText('Company number: 16726411')
    })
})
