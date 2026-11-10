import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { generateDemoActivity, generateDemoPayments } from '@/entities/admin/model/demo-data'
import { renderDemoReportPdf } from './render-demo-pdf'

describe('renderDemoReportPdf', () => {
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
})
