import { expect, test } from '@playwright/test'

test.describe('Auth consent', () => {
    test('sign-in form shows consent checkbox and policy links', async ({ page }) => {
        await page.goto('/auth')

        await expect(page.locator('[data-testid="sign-in-consent-checkbox"]')).toBeVisible()
        await expect(page.locator('[data-testid="sign-in-terms-link"]')).toHaveAttribute(
            'href',
            '/terms-of-service',
        )
        await expect(page.locator('[data-testid="sign-in-privacy-link"]')).toHaveAttribute(
            'href',
            '/privacy-policy',
        )
        await expect(page.locator('[data-testid="sign-in-return-link"]')).toHaveAttribute(
            'href',
            '/return-policy',
        )
        await expect(page.locator('[data-testid="sign-in-terms-link"]')).toHaveAttribute(
            'target',
            '_blank',
        )
    })

    test('sign-up form shows consent checkbox and policy links', async ({ page }) => {
        await page.goto('/auth')
        await page.locator('[data-testid="sign-up-tab"]').click()

        await expect(page.locator('[data-testid="sign-up-consent-checkbox"]')).toBeVisible()
        await expect(page.locator('[data-testid="sign-up-terms-link"]')).toHaveAttribute(
            'href',
            '/terms-of-service',
        )
        await expect(page.locator('[data-testid="sign-up-privacy-link"]')).toHaveAttribute(
            'href',
            '/privacy-policy',
        )
        await expect(page.locator('[data-testid="sign-up-return-link"]')).toHaveAttribute(
            'href',
            '/return-policy',
        )
        await expect(page.locator('[data-testid="sign-up-terms-link"]')).toHaveAttribute(
            'target',
            '_blank',
        )
    })
})
