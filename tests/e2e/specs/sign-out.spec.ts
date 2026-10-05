import { expect, test } from '@playwright/test'
import { signIn } from '../support/auth'

test.describe('Sign out', () => {
    test('is reachable from the dashboard sidebar and ends the session', async ({ page }) => {
        await signIn(page)
        await page.goto('/account')

        await page.locator('[data-testid="logout-button"]').click()

        await expect(page).toHaveURL(/\/auth/)
        await page.goto('/account')
        await expect(page).toHaveURL(/\/auth/)
    })

    test('is reachable from the app sidebar on the photo editor', async ({ page }) => {
        await signIn(page)
        await page.goto('/editor')

        // The editor now lives inside the main app shell, so its sidebar logout is the shared one.
        await expect(page.locator('[data-testid="logout-button"]')).toBeVisible()
        await page.locator('[data-testid="logout-button"]').click()

        await expect(page).toHaveURL(/\/auth/)
    })
})
