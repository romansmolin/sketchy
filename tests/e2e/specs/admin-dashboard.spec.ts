import { expect, test, type Page } from '@playwright/test'
import { signIn, TEST_USER } from '../support/auth'

const ACTIVITY = {
    user: {
        id: 'u1',
        email: 'customer@example.com',
        name: 'Customer',
        createdAt: '2026-01-01T10:00:00Z',
        balance: 1200,
    },
    batches: [
        {
            id: 'b2',
            style: 'noir',
            count: 2,
            completed: 2,
            failed: 0,
            credits: 10,
            startedAt: '2026-03-05T10:00:00Z',
            endedAt: '2026-03-05T10:02:00Z',
        },
        {
            id: 'b1',
            style: 'anime',
            count: 13,
            completed: 12,
            failed: 1,
            credits: 65,
            startedAt: '2026-03-04T10:00:00Z',
            endedAt: '2026-03-04T10:20:00Z',
        },
    ],
    purchases: [
        { id: 'p1', status: 'SUCCESSFUL', amountCents: 3000, currency: 'EUR', credits: 1500, createdAt: '2026-03-04T09:00:00Z' },
        { id: 'p2', status: 'FAILED', amountCents: 1000, currency: 'EUR', credits: 500, createdAt: '2026-03-03T09:00:00Z' },
    ],
}

const searchCustomer = async (page: Page) => {
    await page.route('**/api/admin/user-activity', (route) => route.fulfill({ json: ACTIVITY }))
    await page.goto('/admin')
    await page.locator('[data-testid="admin-user-email"]').fill(ACTIVITY.user.email)
    await page.locator('[data-testid="admin-search"]').click()
}

test.describe('Admin access', () => {
    test('sends guests to sign-in and rejects the API without a session', async ({ page, request }) => {
        await page.goto('/admin')
        await expect(page).toHaveURL(/\/auth/)
        await expect(page.locator('[data-testid="admin-user-email"]')).toHaveCount(0)

        const api = await request.post('/api/admin/receipts', { data: { paymentTokenId: 'p1' } })
        expect(api.status()).toBe(401)
    })
})

// Needs the server running with ADMIN_EMAILS containing the seeded user.
// The receipt API is mocked at the app's own route so specs never reach the external service.
test.describe('Admin dashboard', () => {
    test.beforeEach(async ({ page }) => {
        test.skip(
            !process.env.ADMIN_EMAILS?.includes(TEST_USER.email),
            'ADMIN_EMAILS does not include the seeded user',
        )
        await signIn(page)
    })

    test('shows generations as batches and offers receipts only for paid purchases', async ({ page }) => {
        await searchCustomer(page)

        const batches = page.locator('[data-testid="admin-batch"]')
        await expect(batches).toHaveCount(2)
        await expect(batches.nth(1)).toContainText('13 ×')
        await expect(batches.nth(1)).toContainText('12 completed · 1 failed')
        await expect(page.locator('[data-testid="admin-purchase"]')).toHaveCount(2)
        await expect(page.locator('[data-testid="admin-generate-receipt"]')).toHaveCount(1)
    })

    test('downloads the report and receipt PDFs', async ({ page }) => {
        const file = { contentType: 'application/pdf', base64: 'JVBERi0xLjc=' }
        await page.route('**/api/admin/user-report', (route) => route.fulfill({ json: { file } }))
        await page.route('**/api/admin/receipts', (route) =>
            route.fulfill({ json: { receiptId: '04f368cf273d', file } }),
        )
        await searchCustomer(page)

        const report = page.waitForEvent('download')
        await page.locator('[data-testid="admin-generate-report"]').click()
        expect((await report).suggestedFilename()).toBe('report-customer@example.com.pdf')

        const receipt = page.waitForEvent('download')
        await page.locator('[data-testid="admin-receipt-pdf"]').click()
        expect((await receipt).suggestedFilename()).toBe('receipt-04f368cf273d.pdf')
    })

    test('reports a successful receipt', async ({ page }) => {
        await page.route('**/api/admin/receipts', (route) =>
            route.fulfill({ json: { receiptId: '04f368cf273d', file: null } }),
        )
        await searchCustomer(page)

        await page.locator('[data-testid="admin-generate-receipt"]').click()

        await expect(page.getByText('Receipt 04f368cf273d generated')).toBeVisible()
    })

    test('shows the error when the receipt service fails', async ({ page }) => {
        await page.route('**/api/admin/receipts', (route) =>
            route.fulfill({
                status: 502,
                json: { error: { code: 'INTERNAL_ERROR', message: 'Receipt service responded with 500' } },
            }),
        )
        await searchCustomer(page)

        await page.locator('[data-testid="admin-generate-receipt"]').click()

        await expect(page.getByText('Receipt service responded with 500')).toBeVisible()
    })
})
