import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ICreditRepository } from '../interfaces/credit-repository.interface'
import type { CreatePaymentCheckoutUseCase } from '@/entities/payment/api/server/use-cases/create-payment-checkout.usecase'
import { PurchaseCreditsUseCase } from './purchase-credits.usecase'

function setup() {
    const creditRepo = { getOrCreateBalance: vi.fn(), createTransaction: vi.fn() }
    const checkout = { execute: vi.fn().mockResolvedValue({ checkoutToken: 'token', redirectUrl: 'https://example.test', paymentToken: { id: 'payment-1' } }) }
    const useCase = new PurchaseCreditsUseCase(creditRepo as unknown as ICreditRepository, checkout as unknown as CreatePaymentCheckoutUseCase)
    return { useCase, checkout, creditRepo }
}

describe('PurchaseCreditsUseCase', () => {
    afterEach(() => vi.unstubAllGlobals())

    it('charges the displayed fixed EUR pack price and saves its pricing details', async () => {
        const { useCase, checkout, creditRepo } = setup()
        await useCase.execute('user-1', 1100, 'EUR', 1353)
        expect(checkout.execute).toHaveBeenCalledWith(expect.objectContaining({
            amountCents: 1353, currency: 'EUR', pricingDetails: { gbpToEur: null, rateDate: null, fixedPrice: true },
        }))
        expect(creditRepo.createTransaction).toHaveBeenCalledWith(expect.objectContaining({ amount: 1100, status: 'PENDING' }))
    })

    it('creates a large fractional credit purchase', async () => {
        const { useCase, checkout, creditRepo } = setup()
        await useCase.execute('user-1', 50000.5, 'GBP', 50001)
        expect(checkout.execute).toHaveBeenCalledWith(expect.objectContaining({ amountCents: 50001 }))
        expect(creditRepo.createTransaction).toHaveBeenCalledWith(expect.objectContaining({ amount: 50000.5 }))
    })

    it('rejects a price mismatch before creating a payment', async () => {
        const { useCase, checkout } = setup()
        await expect(useCase.execute('user-1', 1100, 'EUR', 1352)).rejects.toMatchObject({ statusCode: 409 })
        expect(checkout.execute).not.toHaveBeenCalled()
    })

    it('persists the rate used for a converted purchase', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ date: '2026-11-18', rates: { EUR: 1.2 } }) }))
        const { useCase, checkout } = setup()
        await useCase.execute('user-1', 1400, 'EUR', 1680)
        expect(checkout.execute).toHaveBeenCalledWith(expect.objectContaining({
            amountCents: 1680, pricingDetails: { gbpToEur: 1.2, rateDate: '2026-11-18', fixedPrice: false },
        }))
    })

    it('does not create a converted payment when the exchange rate is unavailable', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
        const { useCase, checkout } = setup()
        await expect(useCase.execute('user-1', 1400, 'EUR', 1680)).rejects.toThrow('Exchange rate unavailable')
        expect(checkout.execute).not.toHaveBeenCalled()
    })
})
