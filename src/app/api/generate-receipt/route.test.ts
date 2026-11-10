import { PDFDocument, PDFPage } from 'pdf-lib'
import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'
import { POST } from './route'

const payload = {
    receiptId: '04f368cf273d',
    email: 'laromero92@gmail.com',
    date: '04.03.2026',
    tokens: 200000,
    description: 'Tokens purchase (200000 Tokens)',
    amount: 200000,
    currency: 'EUR',
}

const request = (data: unknown) => new NextRequest('http://localhost/api/generate-receipt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
})

describe('POST /api/generate-receipt', () => {
    it('returns a PDF containing the provided receipt data', async () => {
        const drawText = vi.spyOn(PDFPage.prototype, 'drawText')
        try {
            const response = await POST(request(payload))
            expect(response.status).toBe(200)
            expect(response.headers.get('content-type')).toBe('application/pdf')
            expect((await PDFDocument.load(await response.arrayBuffer())).getPageCount()).toBe(1)
            const text = drawText.mock.calls.map(([value]) => value).join(' ')
            for (const value of [payload.receiptId, payload.email, payload.date, payload.description, '200000', 'EUR 2000.00']) {
                expect(text).toContain(value)
            }
        } finally {
            drawText.mockRestore()
        }
    })

    it('rejects invalid receipt data', async () => {
        for (const invalid of [{ ...payload, date: '31.02.2026' }, { ...payload, amount: -1 }, { ...payload, email: 'invalid' }]) {
            const response = await POST(request(invalid))
            expect(response.status).toBe(400)
            expect(response.headers.get('content-type')).toContain('application/json')
        }
    })
})
