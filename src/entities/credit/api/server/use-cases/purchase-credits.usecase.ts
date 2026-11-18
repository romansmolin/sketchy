import { inject, injectable } from 'inversify'
import type { ICreditRepository } from '../interfaces/credit-repository.interface'
import { AppError } from '@/shared/errors/app-error'
import { CreatePaymentCheckoutUseCase } from '@/entities/payment/api/server/use-cases/create-payment-checkout.usecase'
import { FIXED_PACK_PRICES_EUR, purchasePriceCents, type PurchaseCurrency } from '@/shared/config/purchase-pricing.config'

@injectable()
export class PurchaseCreditsUseCase {
    constructor(
        @inject('ICreditRepository') private creditRepo: ICreditRepository,
        @inject(CreatePaymentCheckoutUseCase)
        private paymentCheckoutUseCase: CreatePaymentCheckoutUseCase,
    ) {}

    async execute(userId: string, credits: number, currency: PurchaseCurrency, expectedAmountCents: number) {
        if (!Number.isSafeInteger(credits) || credits < 1 || credits > 2147483647) {
            throw AppError.validationError('Invalid credit amount')
        }

        const fixedPrice = currency === 'EUR' && Object.hasOwn(FIXED_PACK_PRICES_EUR, credits)
        let rate: number | null = null
        let rateDate: string | null = null
        if (currency === 'EUR' && !fixedPrice) {
            try {
                const response = await fetch('https://api.frankfurter.dev/v1/latest?base=GBP&symbols=EUR', { cache: 'no-store', signal: AbortSignal.timeout(10000) })
                if (!response.ok) throw new Error('Rate unavailable')
                const data: unknown = await response.json()
                if (typeof data !== 'object' || data === null || !('rates' in data) || typeof data.rates !== 'object' || data.rates === null || !('EUR' in data.rates) || typeof data.rates.EUR !== 'number' || !Number.isFinite(data.rates.EUR) || data.rates.EUR <= 0 || !('date' in data) || typeof data.date !== 'string') throw new Error('Invalid rate')
                rate = data.rates.EUR
                rateDate = data.date
            } catch {
                throw AppError.internalError('Exchange rate unavailable. Please try again.')
            }
        }
        const amountCents = purchasePriceCents(credits, currency, rate)
        if (amountCents === null || amountCents > 2147483647) throw AppError.validationError('Invalid purchase amount')
        if (amountCents !== expectedAmountCents) throw AppError.conflictError('The price has changed. Please refresh and review the price before checkout.')

        await this.creditRepo.getOrCreateBalance(userId)

        const description = `Credit purchase: ${credits} credits`

        const checkout = await this.paymentCheckoutUseCase.execute({
            userId,
            amountCents,
            currency,
            description,
            pricingDetails: { gbpToEur: rate, rateDate, fixedPrice },
            metadata: {
                reference_id: `credits:${credits}`,
            },
        })

        const paymentTokenId = checkout.paymentToken.id

        await this.creditRepo.createTransaction({
            userId,
            type: 'grant',
            amount: credits,
            status: 'PENDING',
            reason: description,
            paymentTokenId,
        })

        return {
            checkoutToken: checkout.checkoutToken,
            redirectUrl: checkout.redirectUrl,
        }
    }
}
