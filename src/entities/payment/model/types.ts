export type PaymentTokenStatus =
    | 'CREATED'
    | 'PENDING'
    | 'SUCCESSFUL'
    | 'FAILED'
    | 'DECLINED'
    | 'EXPIRED'
    | 'ERROR'

export interface PaymentToken {
    id: string
    userId: string
    status: PaymentTokenStatus
    gatewayUid: string | null
    gatewayToken: string | null
    trackingId: string | null
    rawPayload: unknown | null
    errorMessage: string | null
    amountCents: number
    currency: string
    createdAt: Date
    updatedAt: Date
}

export interface CreatePaymentTokenInput {
    userId: string
    status: PaymentTokenStatus
    amountCents: number
    currency: string
    trackingId: string
    gatewayUid?: string | null
    gatewayToken?: string | null
    rawPayload?: unknown | null
    pricingDetails?: { gbpToEur: number | null; rateDate: string | null; fixedPrice: boolean }
}

export interface UpdatePaymentTokenInput {
    status?: PaymentTokenStatus
    gatewayUid?: string | null
    gatewayToken?: string | null
    rawPayload?: unknown | null
    errorMessage?: string | null
}
