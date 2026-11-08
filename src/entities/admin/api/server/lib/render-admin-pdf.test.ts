import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { renderReceiptPdf, renderUserReportPdf, type UserReportInput } from './render-admin-pdf'

const DATE = new Date('2026-03-04T10:00:00Z')

const REPORT: UserReportInput = {
    user: { id: 'u1', email: 'customer@example.com', name: 'Customer', createdAt: DATE, balance: 100 },
    batches: [
        {
            id: 'b1',
            style: 'anime',
            count: 13,
            completed: 12,
            failed: 1,
            credits: 65,
            startedAt: DATE,
            endedAt: DATE,
        },
    ],
    purchases: [
        { id: 'p1', status: 'SUCCESSFUL', amountCents: 3000, currency: 'EUR', credits: 1500, createdAt: DATE },
    ],
}

const pageCount = async (base64: string) => (await PDFDocument.load(base64)).getPageCount()

describe('admin PDFs', () => {
    it('renders a one-page receipt', async () => {
        const base64 = await renderReceiptPdf({
            receiptId: '04f368cf273d',
            email: 'customer@example.com',
            date: '04.03.2026',
            tokens: 1500,
            description: 'Tokens purchase (1500 Tokens)',
            amountCents: 3000,
            currency: 'EUR',
        })

        expect(await pageCount(base64)).toBe(1)
    })

    it('renders a report with no activity', async () => {
        expect(await pageCount(await renderUserReportPdf({ ...REPORT, batches: [], purchases: [] }))).toBe(1)
    })

    it('continues on new pages for long histories', async () => {
        const batches = Array.from({ length: 200 }, (_, index) => ({ ...REPORT.batches[0], id: `b${index}` }))

        expect(await pageCount(await renderUserReportPdf({ ...REPORT, batches }))).toBeGreaterThan(1)
    })

    it('does not fail on characters the standard font cannot encode', async () => {
        const user = { ...REPORT.user, name: 'Иван 李 😀' }

        expect(await pageCount(await renderUserReportPdf({ ...REPORT, user }))).toBe(1)
    })
})
