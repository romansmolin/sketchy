import { NextRequest, NextResponse } from 'next/server'
import { generateReceiptPdfSchema } from '@/entities/admin/api/server/contracts/admin.schemas'
import { renderReceiptPdf } from '@/entities/admin/api/server/lib/render-admin-pdf'
import { AppError } from '@/shared/errors/app-error'
import { asyncHandler } from '@/shared/http/async-handler'

export const POST = asyncHandler(async (req: NextRequest) => {
    const result = generateReceiptPdfSchema.safeParse(await req.json().catch(() => null))
    if (!result.success) throw AppError.validationError('Invalid receipt data')

    const { amount, ...receipt } = result.data
    const base64 = await renderReceiptPdf({ ...receipt, amountCents: amount })
    return new NextResponse(Buffer.from(base64, 'base64'), {
        headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': 'attachment; filename="receipt.pdf"',
            'Cache-Control': 'no-store',
        },
    })
})
