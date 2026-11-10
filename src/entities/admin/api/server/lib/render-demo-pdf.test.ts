import { PDFDocument, PDFPage } from 'pdf-lib'
import { describe, expect, it, vi } from 'vitest'
import { generateDemoActivity, generateDemoPayments } from '@/entities/admin/model/demo-data'
import { createDemoReportSchema } from '../contracts/admin.schemas'
import { renderDemoReportPdf } from './render-demo-pdf'

describe('renderDemoReportPdf', () => {
    it('accepts editable payment statuses and rejects an empty status', () => {
        const payment = { id: 'gen_1', date: '01.03.2026', tokens: 10, amountCents: 200, currency: 'USD', status: 'Pending' }
        const report = { email: 'user@example.com', period: 'March', activity: null, payments: [payment] }
        expect(createDemoReportSchema.safeParse(report).success).toBe(true)
        expect(createDemoReportSchema.safeParse({ ...report, payments: [{ ...payment, status: ' ' }] }).success).toBe(false)
    })
    it('renders activity and payments into a valid PDF', async () => {
        const base64 = await renderDemoReportPdf({
            email: 'demo@example.com',
            period: '2026-03-01 - 2026-03-31',
            activity: generateDemoActivity({ firstDate: '2026-03-01', lastDate: '2026-03-31', tokens: 400 }),
            payments: generateDemoPayments(3, '2026-03-01', '2026-03-31'),
        })

        expect((await PDFDocument.load(base64)).getPageCount()).toBeGreaterThanOrEqual(1)
    })

    it('paginates long tables', async () => {
        const base64 = await renderDemoReportPdf({
            email: 'demo@example.com',
            period: '2026-03-01 - 2026-03-31',
            activity: null,
            payments: generateDemoPayments(100, '2026-03-01', '2026-03-31'),
        })

        expect((await PDFDocument.load(base64)).getPageCount()).toBeGreaterThan(1)
    })

    it('renders generation tokens without amount or currency columns', async () => {
        const drawText = vi.spyOn(PDFPage.prototype, 'drawText')
        try {
            const activity = generateDemoActivity({ firstDate: '2026-03-01', lastDate: '2026-03-02', tokens: 250 })
            await renderDemoReportPdf({ email: 'user@example.com', period: 'March', activity, payments: null })

            const texts = drawText.mock.calls.map(([text]) => text)
            expect(texts).toContain('250')
            expect(texts).toContain('Tokens')
            expect(texts).not.toContain('Amount')
            expect(texts).not.toContain('Currency')
            expect(texts.indexOf(activity[0].date)).toBeLessThan(texts.lastIndexOf(activity.at(-1)!.date))
        } finally {
            drawText.mockRestore()
        }
    })

    it('does not draw a watermark on any page', async () => {
        const drawText = vi.spyOn(PDFPage.prototype, 'drawText')
        try {
            await renderDemoReportPdf({
                email: 'user@example.com',
                period: '2026-03-01 - 2026-03-31',
                activity: null,
                payments: generateDemoPayments(100, '2026-03-01', '2026-03-31'),
            })

            expect(drawText.mock.calls.map(([text]) => text).join(' ')).not.toMatch(/sample|demo/i)
        } finally {
            drawText.mockRestore()
        }
    })
})
