import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import { DEMO_MARK, type DemoActivityRow, type DemoPaymentRow } from '../../../model/demo-data'

export type DemoReportInput = {
    email: string
    period: string
    activity: DemoActivityRow[] | null
    payments: DemoPaymentRow[] | null
}

type Column = { header: string; width: number; align?: 'right' }

// Sketch palette (see globals.css): violet primary, lavender surfaces.
const PRIMARY = rgb(0.655, 0.545, 0.98)
const DEEP = rgb(0.357, 0.129, 0.714)
const SURFACE = rgb(0.953, 0.91, 1)
const BORDER = rgb(0.914, 0.847, 0.992)
const TEXT = rgb(0.216, 0.255, 0.318)
const MUTED = rgb(0.42, 0.447, 0.502)
const WHITE = rgb(1, 1, 1)

const A4: [number, number] = [595.28, 841.89]
const MARGIN = 40
const HEADER_H = 86
const FOOTER_H = 40
const ROW_H = 20
const CONTENT_W = A4[0] - MARGIN * 2

const money = (cents: number, currency: string) => `${currency} ${(cents / 100).toFixed(2)}`

export async function renderDemoReportPdf(input: DemoReportInput): Promise<string> {
    const pdf = await PDFDocument.create()
    const regular = await pdf.embedFont(StandardFonts.Helvetica)
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold)

    let page!: PDFPage
    let y = 0

    const text = (value: string, x: number, at: number, size: number, font: PDFFont, color = TEXT, align?: 'right') => {
        const safe = value.replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')
        const left = align === 'right' ? x - font.widthOfTextAtSize(safe, size) : x
        page.drawText(safe, { x: left, y: at, size, font, color })
    }

    const newPage = () => {
        page = pdf.addPage(A4)
        page.drawRectangle({ x: 0, y: A4[1] - HEADER_H, width: A4[0], height: HEADER_H, color: PRIMARY })
        text('usesketch.net', MARGIN, A4[1] - 38, 22, bold, WHITE)
        text('Demo activity report', MARGIN, A4[1] - 60, 11, regular, WHITE)
        text(input.email, A4[0] - MARGIN, A4[1] - 38, 11, bold, WHITE, 'right')
        text(input.period, A4[0] - MARGIN, A4[1] - 60, 10, regular, WHITE, 'right')

        page.drawText(DEMO_MARK, {
            x: 120,
            y: 260,
            size: 44,
            font: bold,
            color: DEEP,
            opacity: 0.1,
            rotate: degrees(40),
        })
        page.drawRectangle({ x: 0, y: 0, width: A4[0], height: FOOTER_H - 10, color: SURFACE })
        text(`${DEMO_MARK} - not a real record. Generated for product demonstration only.`, MARGIN, 14, 8, bold, DEEP)
        y = A4[1] - HEADER_H - 30
    }

    const ensureSpace = (height: number) => {
        if (y - height < FOOTER_H + 10) newPage()
    }

    const section = (title: string, stats: [string, string][]) => {
        ensureSpace(90)
        text(title, MARGIN, y, 14, bold, DEEP)
        y -= 14
        const cardW = (CONTENT_W - 12 * (stats.length - 1)) / stats.length
        stats.forEach(([label, value], i) => {
            const x = MARGIN + i * (cardW + 12)
            page.drawRectangle({ x, y: y - 44, width: cardW, height: 44, color: SURFACE, borderColor: BORDER, borderWidth: 1 })
            text(label, x + 10, y - 16, 8, regular, MUTED)
            text(value, x + 10, y - 35, value.length > 14 ? 11 : 14, bold, DEEP)
        })
        y -= 62
    }

    const table = (columns: Column[], rows: string[][]) => {
        const header = () => {
            page.drawRectangle({ x: MARGIN, y: y - 6, width: CONTENT_W, height: ROW_H, color: DEEP })
            let x = MARGIN
            for (const column of columns) {
                const edge = column.align === 'right' ? x + column.width - 8 : x + 8
                text(column.header, edge, y, 9, bold, WHITE, column.align)
                x += column.width
            }
            y -= ROW_H
        }

        ensureSpace(ROW_H * 3)
        header()
        rows.forEach((row, i) => {
            if (y - ROW_H < FOOTER_H + 10) {
                newPage()
                header()
            }
            if (i % 2 === 0) page.drawRectangle({ x: MARGIN, y: y - 6, width: CONTENT_W, height: ROW_H, color: SURFACE })
            let x = MARGIN
            row.forEach((cell, c) => {
                const column = columns[c]
                const edge = column.align === 'right' ? x + column.width - 8 : x + 8
                text(cell, edge, y, 9, regular, TEXT, column.align)
                x += column.width
            })
            y -= ROW_H
        })
        y -= 18
    }

    newPage()

    if (input.activity) {
        const total = input.activity.at(-1)?.totalSpent ?? 0
        section('Generation activity', [
            ['Generations', String(input.activity.length)],
            ['Tokens spent', String(total)],
            ['Period', input.period],
        ])
        table(
            [
                { header: '#', width: 30 },
                { header: 'Date', width: 62 },
                { header: 'Time', width: 40 },
                { header: 'Type', width: 140 },
                { header: 'Tokens', width: 40, align: 'right' },
                { header: 'Amount', width: 42, align: 'right' },
                { header: 'Currency', width: 45, align: 'right' },
                { header: 'Status', width: 50, align: 'right' },
                { header: 'Total spent', width: 66, align: 'right' },
            ],
            input.activity.map((r) => [
                String(r.index),
                r.date,
                r.time,
                r.type,
                String(r.tokens),
                (r.amountCents / 100).toFixed(2),
                r.currency,
                r.status,
                String(r.totalSpent),
            ]),
        )
    }

    if (input.payments) {
        const cents = input.payments.reduce((sum, r) => sum + r.amountCents, 0)
        const currency = input.payments[0]?.currency ?? 'EUR'
        section('Payment history', [
            ['Payments', String(input.payments.length)],
            ['Tokens', String(input.payments.reduce((sum, r) => sum + r.tokens, 0))],
            ['Total', money(cents, currency)],
        ])
        table(
            [
                { header: 'ID', width: 190 },
                { header: 'Date', width: 80 },
                { header: 'Amount', width: 70, align: 'right' },
                { header: 'Currency', width: 65, align: 'right' },
                { header: 'Tokens', width: 55, align: 'right' },
                { header: 'Status', width: 55, align: 'right' },
            ],
            input.payments.map((r) => [
                r.id,
                r.date,
                (r.amountCents / 100).toFixed(2),
                r.currency,
                String(r.tokens),
                r.status,
            ]),
        )
    }

    return pdf.saveAsBase64()
}
