import { inject, injectable } from 'inversify'
import crypto from 'node:crypto'
import { AppError } from '@/shared/errors/app-error'
import { ErrorCode } from '@/shared/errors/error-codes'
import type { IAdminRepository } from '../interfaces/admin-repository.interface'
import { renderReceiptPdf } from '../lib/render-admin-pdf'

export const RECEIPT_API_URL = 'https://www.sharpixai.com/api/generate-receipt'
const RECEIPT_API_TIMEOUT_MS = 15_000

const receiptServiceError = (message: string) => new AppError(message, ErrorCode.INTERNAL_ERROR, 502)

/** DD.MM.YYYY in UTC, the format the receipt API expects. */
const formatReceiptDate = (date: Date) => {
    const [year, month, day] = date.toISOString().slice(0, 10).split('-')
    return `${day}.${month}.${year}`
}

@injectable()
export class GenerateReceiptUseCase {
    constructor(@inject('IAdminRepository') private adminRepo: IAdminRepository) {}

    private async loadPaidPurchase(paymentTokenId: string) {
        const purchase = await this.adminRepo.findPurchaseForReceipt(paymentTokenId)
        if (!purchase) throw AppError.notFoundError('Purchase not found')

        if (
            purchase.paymentStatus !== 'SUCCESSFUL' ||
            purchase.transactionStatus !== 'SUCCESSFUL' ||
            purchase.credits === null
        ) {
            throw AppError.conflictError('Receipts are available only for successful purchases')
        }

        const payload = {
            // Derived from the payment, so repeat requests produce the same receipt number.
            receiptId: crypto.createHash('sha256').update(purchase.id).digest('hex').slice(0, 12),
            email: purchase.email,
            date: formatReceiptDate(purchase.createdAt),
            tokens: purchase.credits,
            description: `Tokens purchase (${purchase.credits} Tokens)`,
            amount: purchase.amountCents,
            currency: purchase.currency,
        }

        return { payload, amountCents: purchase.amountCents }
    }

    /** Builds the PDF locally from the same data as the API receipt, without an external call. */
    async createPdf(paymentTokenId: string) {
        const { payload, amountCents } = await this.loadPaidPurchase(paymentTokenId)
        const base64 = await renderReceiptPdf({ ...payload, amountCents })

        return { receiptId: payload.receiptId, file: { contentType: 'application/pdf', base64 } }
    }

    async execute(paymentTokenId: string) {
        const { payload } = await this.loadPaidPurchase(paymentTokenId)

        let response: Response
        try {
            response = await fetch(RECEIPT_API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(RECEIPT_API_TIMEOUT_MS),
            })
        } catch (error) {
            console.error('[GenerateReceiptUseCase] Receipt API unreachable', error)
            throw receiptServiceError('Receipt service is unavailable')
        }

        if (!response.ok) {
            console.error(`[GenerateReceiptUseCase] Receipt API responded ${response.status}`)
            throw receiptServiceError(`Receipt service responded with ${response.status}`)
        }

        // shortcut: the API's success body is unspecified, so JSON is treated as "done" and anything else as a file; map real fields once known.
        const contentType = response.headers.get('content-type') ?? 'application/octet-stream'
        if (contentType.includes('json')) {
            return { receiptId: payload.receiptId, file: null }
        }

        const base64 = Buffer.from(await response.arrayBuffer()).toString('base64')
        return { receiptId: payload.receiptId, file: { contentType, base64 } }
    }
}
