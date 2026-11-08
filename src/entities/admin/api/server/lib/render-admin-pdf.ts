import { PDFDocument, StandardFonts } from 'pdf-lib'
import { getGenerationStyle } from '@/shared/config/generation-styles'
import type { GenerationBatch } from '../../../model/group-generations'
import type { AdminPurchase, AdminUserActivity } from '../interfaces/admin-repository.interface'

const A4: [number, number] = [595.28, 841.89]
const MARGIN = 50
const MAX_LINE_LENGTH = 100

// shortcut: standard PDF fonts cover Latin only, other characters print as "?"; embed a Unicode font if non-Latin names appear.
const toPdfText = (value: string) => value.replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')

const formatDateTime = (date: Date) => `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`

const formatMoney = (amountCents: number, currency: string) =>
    `${currency} ${(amountCents / 100).toFixed(2)}`

async function createPdfWriter() {
    const pdf = await PDFDocument.create()
    const regular = await pdf.embedFont(StandardFonts.Helvetica)
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
    let page = pdf.addPage(A4)
    let y = A4[1] - MARGIN

    const write = (text: string, size: number, font: typeof regular, gap: number) => {
        if (y < MARGIN) {
            page = pdf.addPage(A4)
            y = A4[1] - MARGIN
        }
        page.drawText(toPdfText(text).slice(0, MAX_LINE_LENGTH), { x: MARGIN, y, size, font })
        y -= gap
    }

    return {
        title: (text: string) => write(text, 20, bold, 30),
        section: (text: string) => {
            y -= 10
            write(text, 13, bold, 20)
        },
        line: (text: string) => write(text, 10, regular, 16),
        save: () => pdf.saveAsBase64(),
    }
}

export type ReceiptPdfInput = {
    receiptId: string
    email: string
    date: string
    tokens: number
    description: string
    amountCents: number
    currency: string
}

export async function renderReceiptPdf(receipt: ReceiptPdfInput): Promise<string> {
    const writer = await createPdfWriter()

    writer.title('Receipt')
    writer.line(`Receipt number: ${receipt.receiptId}`)
    writer.line(`Date: ${receipt.date}`)
    writer.line(`Customer: ${receipt.email}`)
    writer.section('Purchase')
    writer.line(receipt.description)
    writer.line(`Tokens: ${receipt.tokens}`)
    writer.line(`Total: ${formatMoney(receipt.amountCents, receipt.currency)}`)

    return writer.save()
}

export type UserReportInput = {
    user: AdminUserActivity['user']
    batches: GenerationBatch[]
    purchases: AdminPurchase[]
}

export async function renderUserReportPdf(
    { user, batches, purchases }: UserReportInput,
    generatedAt = new Date(),
): Promise<string> {
    const writer = await createPdfWriter()

    writer.title('User activity report')
    writer.line(`Generated from stored records: ${formatDateTime(generatedAt)}`)

    writer.section('Customer')
    writer.line(`Name: ${user.name}`)
    writer.line(`Email: ${user.email}`)
    writer.line(`Joined: ${formatDateTime(user.createdAt)}`)
    writer.line(`Balance: ${user.balance} credits`)

    writer.section('Generation history')
    if (batches.length === 0) writer.line('No generations')
    for (const batch of batches) {
        const style = getGenerationStyle(batch.style)?.label ?? batch.style
        writer.line(
            `${formatDateTime(batch.startedAt)} | ${batch.count} x ${style} | ` +
                `${batch.completed} completed, ${batch.failed} failed | ${batch.credits} credits`,
        )
    }

    writer.section('Purchases')
    if (purchases.length === 0) writer.line('No purchases')
    for (const purchase of purchases) {
        writer.line(
            `${formatDateTime(purchase.createdAt)} | ${formatMoney(purchase.amountCents, purchase.currency)} | ` +
                `${purchase.credits ?? 0} credits | ${purchase.status.toLowerCase()}`,
        )
    }

    return writer.save()
}
