import type { Page } from '@playwright/test'

/**
 * Seeded test account (see `prisma/seed.mts`). Credentials can be overridden with
 * env vars so CI can point at its own fixture user.
 */
export const TEST_USER = {
    email: process.env.E2E_USER_EMAIL ?? 'test@example.com',
    password: process.env.E2E_USER_PASSWORD ?? 'test12345',
}

/**
 * Signs in through the UI and waits for the post-login redirect. Use in specs
 * that exercise authenticated pages (`/wallet`, `/account`, `/gallery`, ...).
 */
export async function signIn(page: Page): Promise<void> {
    await page.goto('/auth')

    await page.locator('[data-testid="email-input"]').fill(TEST_USER.email)
    await page.locator('[data-testid="password-input"]').fill(TEST_USER.password)

    const consent = page.locator('[data-testid="sign-in-consent-checkbox"]')
    if (await consent.count()) {
        await consent.check()
    }

    await page.locator('[data-testid="submit-button"]').click()
    await page.waitForURL(/\/generate-image/)
}
