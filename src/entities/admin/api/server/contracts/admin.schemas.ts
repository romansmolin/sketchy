import { z } from 'zod'
import { MAX_DEMO_PAYMENT_ROWS, MAX_DEMO_TOKENS } from '../../../model/demo-data'

export const getUserActivitySchema = z.object({
    email: z.string().trim().toLowerCase().email(),
})

export const generateReceiptSchema = z.object({
    paymentTokenId: z.string().min(1),
    format: z.enum(['api', 'pdf']).default('api'),
})

export const generateReceiptPdfSchema = z.object({
    receiptId: z.string().trim().min(1).max(80),
    email: z.string().trim().email().max(80),
    date: z.string().regex(/^\d{2}\.\d{2}\.\d{4}$/).refine((value) => {
        const [day, month, year] = value.split('.').map(Number)
        const date = new Date(Date.UTC(year, month - 1, day))
        return year >= 100 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    }),
    tokens: z.number().finite().positive(),
    description: z.string().trim().min(1).max(100),
    amount: z.number().int().nonnegative().safe(),
    currency: z.string().regex(/^[A-Z]{3}$/),
})

const short = z.string().max(80)

const demoActivityRowSchema = z.object({
    index: z.number().int().positive(),
    date: short,
    time: short,
    type: short,
    tokens: z.number().finite().positive(),
    amountCents: z.number().int().positive(),
    currency: z.string().length(3),
    status: z.literal('Successful'),
    totalSpent: z.number().int().positive(),
})

const demoPaymentRowSchema = z.object({
    id: short,
    date: short,
    tokens: z.number().finite().positive(),
    amountCents: z.number().int().positive(),
    currency: z.string().length(3),
    status: z.string().trim().min(1).max(80),
})

/** The server renders the submitted activity and payment rows. */
export const createDemoReportSchema = z
    .object({
        email: z.string().trim().email().max(254),
        period: short,
        activity: z.array(demoActivityRowSchema).max(MAX_DEMO_TOKENS).nullable(),
        payments: z.array(demoPaymentRowSchema).max(MAX_DEMO_PAYMENT_ROWS).nullable(),
    })
    .refine((report) => report.activity?.length || report.payments?.length, {
        message: 'Generate activity or payments first',
    })
