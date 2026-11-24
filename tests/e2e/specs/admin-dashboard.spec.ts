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

const selectToday = async (page: Page, trigger: ReturnType<Page['getByTestId']>) => {
    await trigger.click()
    const today = await page.evaluate(() => new Date().toLocaleDateString())
    await page.locator('[data-slot="popover-content"][data-state="open"]').locator(`button[data-day="${today}"]`).click()
}

const fillDashboard = async (page: Page) => {
    await page.getByTestId('demo-email').fill('customer@example.com')
    await selectToday(page, page.getByTestId('demo-first-date'))
    await selectToday(page, page.getByTestId('demo-last-date'))
    await page.getByTestId('demo-bought').fill('100')
    await page.getByTestId('demo-tokens').fill('60')
    await page.getByTestId('demo-rows').fill('12')
    for (const label of ['AI Chat', 'Editor', 'Transform Images', 'Collage', 'Meme generator', 'Thumbnail maker', 'Banner maker', 'Social formats']) {
        await page.getByLabel(label, { exact: true }).fill('2')
    }
}

test.describe('Generated dashboard', () => {
    test.beforeEach(async ({ page }) => {
        await signIn(page)
        await page.goto('/admin')
        await fillDashboard(page)
    })

    test('generates and edits a report, then hides the configuration', async ({ page }) => {
        await page.getByTestId('demo-bought').fill('2000')
        await page.getByTestId('demo-tokens').fill('1000')
        await page.getByTestId('demo-generate').click()
        const ids = await page.getByTestId('demo-activity-table').locator('tbody tr td:first-child').allTextContents()
        expect(ids).toHaveLength(10)
        expect(new Set(ids).size).toBe(10)
        expect(ids.every((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id))).toBe(true)
        const costs = await page.getByTestId('demo-activity-table').locator('tbody tr td:nth-child(2)').allTextContents()
        expect(costs.every((cost) => [5, 6, 10, 20, 30].includes(Number(cost)))).toBe(true)
        await page.getByTestId('demo-bought').fill('100')
        await page.getByTestId('demo-tokens').fill('60')
        await page.getByTestId('demo-generate').click()
        await expect(page.getByTestId('demo-summary')).toContainText('40')
        await expect(page.getByText(/^\d{4}-\d{2}-\d{2} — \d{4}-\d{2}-\d{2}$/)).toHaveCount(0)
        await expect(page.getByTestId('demo-usage').locator('[data-slot="card-title"]')).toHaveCount(8)
        await expect(page.getByTestId('demo-activity-table').locator('tbody tr')).toHaveCount(10)
        await expect(page.getByRole('button', { name: 'See more' })).toBeVisible()
        const firstRow = page.getByTestId('demo-activity-table').locator('tbody tr').first()
        const generationId = await firstRow.locator('td').first().innerText()
        await expect(page.getByRole('columnheader', { name: 'Type', exact: true })).toBeVisible()
        const generationType = await firstRow.locator('td').nth(2).innerText()
        expect(generationType).not.toBe('')
        expect(ids).not.toContain(generationId)
        await firstRow.getByRole('button', { name: 'More information' }).click()
        await expect(page.getByRole('dialog')).toHaveCount(0)
        await expect(firstRow).toContainText(generationType)

        await page.getByTestId('demo-tokens').fill('70')
        await expect(page.getByTestId('demo-summary')).toContainText('40')
        await page.getByTestId('demo-generate').click()
        await expect(page.getByTestId('demo-summary')).toContainText('30')
        await page.getByRole('button', { name: 'Hide', exact: true }).click()
        await expect(page.getByTestId('demo-email')).toHaveCount(0)
        await expect(page.getByTestId('demo-payment-rows')).toHaveCount(0)
        await expect(page.getByTestId('demo-summary')).toBeVisible()
        await page.reload()
        await expect(page.getByTestId('demo-email')).toBeVisible()
    })

    test('reveals all 17 generations and collapses them after generating again', async ({ page }) => {
        await page.getByTestId('demo-bought').fill('200')
        await page.getByTestId('demo-tokens').fill('100')
        await page.getByTestId('demo-rows').fill('17')
        await page.getByTestId('demo-generate').click()
        const rows = page.getByTestId('demo-activity-table').locator('tbody tr')
        await expect(rows).toHaveCount(10)
        await page.getByRole('button', { name: 'See more' }).click()
        await expect(rows).toHaveCount(17)
        await expect(page.getByRole('button', { name: 'See more' })).toHaveCount(0)
        await page.getByTestId('demo-generate').click()
        await expect(rows).toHaveCount(10)
        await expect(page.getByRole('button', { name: 'See more' })).toBeVisible()
    })

    test('rejects impossible token totals and handles no generations', async ({ page }) => {
        await page.getByTestId('demo-rows').fill('61')
        await page.getByTestId('demo-generate').click()
        await expect(page.getByText('Not enough tokens for the requested generation rows')).toBeVisible()
        await expect(page.getByTestId('demo-summary')).toHaveCount(0)
        await page.getByTestId('demo-tokens').fill('0')
        await page.getByTestId('demo-rows').fill('0')
        await page.getByTestId('demo-generate').click()
        await expect(page.getByText('No generations yet')).toBeVisible()
        await expect(page.getByRole('button', { name: 'More information' })).toHaveCount(0)
        await expect(page.getByRole('button', { name: 'See more' })).toHaveCount(0)
    })

    test('keeps an empty payment history as the last report block after hiding', async ({ page }) => {
        await page.getByTestId('demo-generate').click()
        await page.getByRole('button', { name: 'Hide', exact: true }).click()
        await expect(page.getByTestId('demo-payment-history')).toBeVisible()
        await expect(page.getByTestId('demo-payment-history')).toContainText('No payments yet')
        await expect(page.getByTestId('demo-generator').locator(':scope > :last-child')).toHaveAttribute('data-testid', 'demo-payment-history')
    })

    test('preserves completed payment fields on hide and rejects incomplete rows', async ({ page }) => {
        await page.getByTestId('demo-generate').click()
        await page.getByTestId('demo-payment-rows').fill('1')
        await page.getByTestId('generate-payment-rows').click()
        await expect(page.getByLabel('Amount 1')).toHaveValue('1.00')
        await expect(page.getByLabel('Tokens 1')).toHaveValue('100')
        await expect(page.getByLabel('Currency 1')).toContainText('GBP')
        await expect(page.getByLabel('Status 1')).toContainText('Successful')
        await expect(page.getByLabel('Date 1')).not.toContainText('Pick a date')
        await page.getByLabel('Amount 1').fill('0')
        await page.getByRole('button', { name: 'Hide', exact: true }).click()
        await expect(page.getByTestId('payment-input-table')).toBeVisible()
        await expect(page.getByText('Enter a positive amount and token count, a three-letter currency, and a status for each payment')).toBeVisible()
        await page.getByLabel('Amount 1').fill('12.34')
        await page.getByLabel('Tokens 1').fill('45')
        await page.getByRole('button', { name: 'Hide', exact: true }).click()
        await expect(page.getByTestId('payment-input-table')).toHaveCount(0)
        await expect(page.getByTestId('demo-payment-history')).toContainText('12.34')
        await expect(page.getByTestId('demo-payment-history')).toContainText('Successful')
    })
})

test('creates payment history from manually entered fields', async ({ page }) => {
    await signIn(page)
    await page.goto('/admin')
    await page.getByTestId('demo-payment-rows').fill('1')
    await page.getByTestId('generate-payment-rows').click()
    await expect(page.getByTestId('payment-input-table').locator('tbody tr')).toHaveCount(1)
    await expect(page.getByText('Payment details', { exact: true })).toHaveCount(0)
    await expect(page.getByTestId('demo-activity-table')).toHaveCount(0)
    await page.getByLabel('Amount 1').fill('')
    await page.getByRole('button', { name: 'Create table' }).click()
    await expect(page.getByTestId('demo-payments-table')).toHaveCount(0)
    await page.getByLabel('Amount 1').fill('12.34')
    await page.getByLabel('Currency 1').click()
    await page.getByRole('option', { name: 'USD' }).click()
    await page.getByLabel('Tokens 1').fill('45')
    await page.getByLabel('Status 1').click()
    await page.getByRole('option', { name: 'Pending' }).click()
    await page.getByRole('button', { name: 'Create table' }).click()
    const history = page.getByTestId('demo-payments-table')
    const today = await page.evaluate(() => {
        const date = new Date()
        return [date.getDate(), date.getMonth() + 1, date.getFullYear()].map((part) => String(part).padStart(2, '0')).join('.')
    })
    await expect(history).toContainText(today)
    await expect(history).toContainText('12.34')
    await expect(history).toContainText('USD')
    await expect(history).toContainText('45')
    await expect(history).toContainText('Pending')
    await page.getByLabel('Status 1').click()
    await page.getByRole('option', { name: 'Successful' }).click()
    await expect(history).toContainText('Pending')
    await page.getByRole('button', { name: 'Create table' }).click()
    await expect(history).toContainText('Successful')
    await fillDashboard(page)
    await page.getByTestId('demo-generate').click()
    await expect(history).toContainText('Successful')
    await page.getByRole('button', { name: 'Hide', exact: true }).click()
    await expect(history).toBeVisible()
    await expect(history).toContainText('Successful')
})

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
