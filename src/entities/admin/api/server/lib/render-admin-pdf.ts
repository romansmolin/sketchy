import { PDFDocument, PDFName, PDFString, StandardFonts, rgb, type PDFFont } from 'pdf-lib'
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
    const pdf = await PDFDocument.create()
    const regular = await pdf.embedFont(StandardFonts.Helvetica)
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
    const page = pdf.addPage(A4)
    const purple = rgb(0.357, 0.129, 0.714)
    const primary = rgb(0.655, 0.545, 0.98)
    const surface = rgb(0.953, 0.91, 1)
    const border = rgb(0.914, 0.847, 0.992)
    const dark = rgb(0.216, 0.255, 0.318)
    const muted = rgb(0.42, 0.447, 0.502)
    const white = rgb(1, 1, 1)
    const width = A4[0] - MARGIN * 2
    const text = (value: string, x: number, y: number, size: number, font: PDFFont, color = dark, maxWidth?: number) => {
        const safe = toPdfText(value)
        const fitted = maxWidth ? Math.min(size, size * maxWidth / Math.max(font.widthOfTextAtSize(safe, size), 1)) : size
        page.drawText(safe, { x, y, size: fitted, font, color })
    }

    page.drawRectangle({ x: 0, y: A4[1] - 130, width: A4[0], height: 130, color: primary })
    text('usesketch.net', MARGIN, A4[1] - 53, 20, bold, white)
    text('Receipt', MARGIN, A4[1] - 94, 26, bold, white)

    text('RECEIPT NUMBER', MARGIN, 670, 9, bold, muted)
    text(receipt.receiptId, MARGIN, 648, 12, bold, dark, 250)
    text('DATE', 390, 670, 9, bold, muted)
    text(receipt.date, 390, 648, 12, bold)
    page.drawLine({ start: { x: MARGIN, y: 622 }, end: { x: A4[0] - MARGIN, y: 622 }, thickness: 1, color: border })

    text('CUSTOMER', MARGIN, 591, 9, bold, muted)
    text(receipt.email, MARGIN, 567, 13, bold, dark, width)
    text('PURCHASE DETAILS', MARGIN, 515, 10, bold, purple)

    page.drawRectangle({ x: MARGIN, y: 405, width, height: 88, color: surface, borderColor: border, borderWidth: 1 })
    text('Description', MARGIN + 16, 467, 9, regular, muted)
    text(receipt.description, MARGIN + 16, 443, 12, bold, dark, width - 32)
    text(`Tokens: ${receipt.tokens}`, MARGIN + 16, 421, 10, regular)

    text('Total', MARGIN, 361, 12, bold, dark)
    const total = formatMoney(receipt.amountCents, receipt.currency)
    const totalSize = 21
    const totalWidth = bold.widthOfTextAtSize(total, totalSize)
    text(total, A4[0] - MARGIN - totalWidth, 357, totalSize, bold, purple)
    page.drawLine({ start: { x: MARGIN, y: 335 }, end: { x: A4[0] - MARGIN, y: 335 }, thickness: 1, color: border })
    page.drawLine({ start: { x: MARGIN, y: 140 }, end: { x: A4[0] - MARGIN, y: 140 }, thickness: 1, color: border })
    text('DIGIWEB SOLUTIONS LTD | Company number: 16726411', MARGIN, 122, 9, bold, dark)
    text('Suite 6038, 128 Aldersgate Street, Barbican, London, England, EC1A 4AE', MARGIN, 106, 9, regular, muted)
    text('info@usesketch.net', MARGIN, 90, 9, regular, muted)
    const policy = 'Refund & Return Policy'
    text(policy, MARGIN, 66, 9, regular, purple)
    const annotation = pdf.context.register(pdf.context.obj({
        Type: 'Annot',
        Subtype: 'Link',
        Rect: [MARGIN, 63, MARGIN + regular.widthOfTextAtSize(policy, 9), 77],
        Border: [0, 0, 0],
        A: { Type: 'Action', S: 'URI', URI: PDFString.of('https://www.usesketch.net/return-policy') },
    }))
    page.node.set(PDFName.of('Annots'), pdf.context.obj([annotation]))

    return pdf.saveAsBase64()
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
