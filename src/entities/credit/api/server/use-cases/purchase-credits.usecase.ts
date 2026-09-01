import { inject, injectable } from 'inversify'
import type { ICreditRepository } from '../interfaces/credit-repository.interface'
import { AppError } from '@/shared/errors/app-error'
import { CreatePaymentCheckoutUseCase } from '@/entities/payment/api/server/use-cases/create-payment-checkout.usecase'
import {
    CENTS_PER_CREDIT,
    CREDIT_CURRENCY,
    MAX_CREDITS,
    MIN_CREDITS,
} from '@/shared/config/credit-pricing.config'

@injectable()
export class PurchaseCreditsUseCase {
    constructor(
        @inject('ICreditRepository') private creditRepo: ICreditRepository,
        @inject(CreatePaymentCheckoutUseCase)
        private paymentCheckoutUseCase: CreatePaymentCheckoutUseCase,
    ) {}

    async execute(userId: string, credits: number) {
        if (!Number.isInteger(credits) || credits < MIN_CREDITS || credits > MAX_CREDITS) {
            throw AppError.validationError(
                `Credits must be an integer between ${MIN_CREDITS} and ${MAX_CREDITS}`,
            )
        }

        const amountCents = credits * CENTS_PER_CREDIT

        await this.creditRepo.getOrCreateBalance(userId)

        const description = `Credit purchase: ${credits} credits`

        const checkout = await this.paymentCheckoutUseCase.execute({
            userId,
            amountCents,
            currency: CREDIT_CURRENCY,
            description,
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
