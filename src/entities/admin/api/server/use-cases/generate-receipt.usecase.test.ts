// Inversify decorators read design-time metadata.
import 'reflect-metadata'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { ErrorCode } from '@/shared/errors/error-codes'
import type { IAdminRepository, ReceiptPurchase } from '../interfaces/admin-repository.interface'
import { GenerateReceiptUseCase, RECEIPT_API_URL } from './generate-receipt.usecase'

const PURCHASE: ReceiptPurchase = {
    id: 'payment-1',
    email: 'customer@example.com',
    paymentStatus: 'SUCCESSFUL',
    transactionStatus: 'SUCCESSFUL',
    amountCents: 3000,
    currency: 'EUR',
    credits: 1500,
    createdAt: new Date('2026-03-04T23:30:00Z'),
}

describe('GenerateReceiptUseCase', () => {
    let fetchMock: Mock
    let findPurchase: Mock
    let useCase: GenerateReceiptUseCase

    beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => {})
        fetchMock = vi.fn(async () => Response.json({ ok: true }))
        vi.stubGlobal('fetch', fetchMock)
        findPurchase = vi.fn(async () => PURCHASE)
        useCase = new GenerateReceiptUseCase({
            findPurchaseForReceipt: findPurchase,
        } as unknown as IAdminRepository)
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
    })

    it('posts the receipt built from the purchase data', async () => {
        const result = await useCase.execute('payment-1')

        const [url, init] = fetchMock.mock.calls[0]
        expect(url).toBe(RECEIPT_API_URL)
        expect(init.method).toBe('POST')
        expect(JSON.parse(init.body)).toEqual({
            receiptId: expect.stringMatching(/^[0-9a-f]{12}$/),
            email: 'customer@example.com',
            date: '04.03.2026',
            tokens: 1500,
            description: 'Tokens purchase (1500 Tokens)',
            amount: 3000,
            currency: 'EUR',
        })
        expect(result.file).toBeNull()
    })

    it('uses the same receipt number for repeat requests', async () => {
        const first = await useCase.execute('payment-1')
        const second = await useCase.execute('payment-1')
        expect(second.receiptId).toBe(first.receiptId)
    })

    it('returns a non-JSON response as a file', async () => {
        fetchMock.mockResolvedValueOnce(
            new Response('pdf-bytes', { headers: { 'content-type': 'application/pdf' } }),
        )

        const result = await useCase.execute('payment-1')

        expect(result.file).toEqual({
            contentType: 'application/pdf',
            base64: Buffer.from('pdf-bytes').toString('base64'),
        })
    })

    it('rejects an unknown purchase without calling the API', async () => {
        findPurchase.mockResolvedValueOnce(null)

        await expect(useCase.execute('missing')).rejects.toMatchObject({ code: ErrorCode.NOT_FOUND })
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it.each([
        { paymentStatus: 'PENDING' },
        { paymentStatus: 'FAILED' },
        { transactionStatus: 'PENDING' },
        { credits: null },
    ])('refuses a receipt for an unpaid purchase: %o', async (override) => {
        findPurchase.mockResolvedValueOnce({ ...PURCHASE, ...override })

        await expect(useCase.execute('payment-1')).rejects.toMatchObject({ code: ErrorCode.CONFLICT })
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('builds a PDF for a paid purchase without calling the API', async () => {
        const result = await useCase.createPdf('payment-1')

        expect(result.file.contentType).toBe('application/pdf')
        expect(Buffer.from(result.file.base64, 'base64').subarray(0, 4).toString()).toBe('%PDF')
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('refuses a PDF for an unpaid purchase', async () => {
        findPurchase.mockResolvedValueOnce({ ...PURCHASE, paymentStatus: 'FAILED' })

        await expect(useCase.createPdf('payment-1')).rejects.toMatchObject({ code: ErrorCode.CONFLICT })
    })

    it('maps an API error response to 502', async () => {
        fetchMock.mockResolvedValueOnce(new Response('nope', { status: 500 }))

        await expect(useCase.execute('payment-1')).rejects.toMatchObject({
            statusCode: 502,
            message: 'Receipt service responded with 500',
        })
    })

    it('maps a network failure to 502', async () => {
        fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'))

        await expect(useCase.execute('payment-1')).rejects.toMatchObject({
            statusCode: 502,
            message: 'Receipt service is unavailable',
        })
    })
})
