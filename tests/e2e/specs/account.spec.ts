import { expect, test } from '@playwright/test'
import { TEST_USER, signIn } from '../support/auth'

test.describe('Account page', () => {
    test('redirects to auth when signed out', async ({ page }) => {
        await page.goto('/account')
        await expect(page).toHaveURL(/\/auth/)
    })

    test('shows profile, password and delete sections when signed in', async ({ page }) => {
        await signIn(page)

        await page.goto('/account')

        await expect(page.locator('[data-testid="profile-form"]')).toBeVisible()
        await expect(page.locator('[data-testid="account-name-input"]')).toHaveValue(
            /.+/,
        )
        await expect(page.locator('[data-testid="account-email"]')).toHaveValue(
            TEST_USER.email,
        )
        await expect(page.locator('[data-testid="password-form"]')).toBeVisible()
        await expect(page.locator('[data-testid="danger-zone"]')).toBeVisible()

        // Delete confirmation is gated behind an explicit modal.
        await page.locator('[data-testid="delete-account-open"]').click()
        await expect(page.locator('[data-testid="delete-account-modal"]')).toBeVisible()
        await expect(page.locator('[data-testid="delete-account-confirm"]')).toBeVisible()
        await page.locator('[data-testid="delete-account-cancel"]').click()
        await expect(page.locator('[data-testid="delete-account-modal"]')).toHaveCount(0)
    })
})
