import { expect, test } from '@playwright/test'

const legalRoutes = [
    { path: '/terms-of-service', heading: 'Terms of Service' },
    { path: '/privacy-policy', heading: 'Privacy Policy' },
    { path: '/return-policy', heading: 'Return Policy' },
    { path: '/cookie-policy', heading: 'Cookie Policy' },
]

test.describe('Legal pages', () => {
    for (const route of legalRoutes) {
        test(`${route.path} returns 200 and renders its heading`, async ({ page }) => {
            const response = await page.goto(route.path)

            expect(response?.status()).toBe(200)
            await expect(
                page.getByRole('heading', { level: 1, name: route.heading }),
            ).toBeVisible()
        })
    }

    test('terms of service renders a table of contents that jumps to a section', async ({
        page,
    }) => {
        await page.goto('/terms-of-service')

        const toc = page.locator('[data-testid="legal-toc"]')
        await expect(toc).toBeVisible()

        const firstEntry = toc.locator('a').first()
        const href = await firstEntry.getAttribute('href')
        expect(href).toBeTruthy()

        const sectionId = href!.replace('#', '')
        await firstEntry.click()

        await expect(page).toHaveURL(new RegExp(`#${sectionId}$`))
        await expect(page.locator(`section#${sectionId}`)).toBeVisible()
    })

    test('cookie policy lists both cookie names', async ({ page }) => {
        await page.goto('/cookie-policy')

        await expect(
            page.getByRole('cell', { name: 'better-auth.session_token' }),
        ).toBeVisible()
        await expect(
            page.getByRole('cell', { name: 'better-auth.session_data' }),
        ).toBeVisible()
    })

    test('footer exposes a working cookie policy link from the home page', async ({ page }) => {
        await page.goto('/')

        const cookieLink = page.locator('footer a[href="/cookie-policy"]')
        await expect(cookieLink).toBeVisible()

        await cookieLink.click()
        await expect(page).toHaveURL(/\/cookie-policy$/)
        await expect(
            page.getByRole('heading', { level: 1, name: 'Cookie Policy' }),
        ).toBeVisible()
    })
})
