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

    test('is reachable from the photo editor sidebar', async ({ page }) => {
        await signIn(page)
        await page.goto('/editor')

        await expect(page.locator('[data-testid="editor-sidebar"] [data-testid="logout-button"]')).toBeVisible()
        await page.locator('[data-testid="editor-sidebar"] [data-testid="logout-button"]').click()

        await expect(page).toHaveURL(/\/auth/)
    })
})
