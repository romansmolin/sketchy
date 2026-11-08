import { NextRequest, NextResponse } from 'next/server'
import { asyncHandler } from '@/shared/http/async-handler'
import { container } from '@/shared/lib/di/container.server'
import { requireAdmin } from '@/shared/lib/auth/require-admin'
import { AppError } from '@/shared/errors/app-error'
import { generateReceiptSchema } from '@/entities/admin/api/server/contracts/admin.schemas'
import { GenerateReceiptUseCase } from '@/entities/admin/api/server/use-cases/generate-receipt.usecase'

/**
 * POST /api/admin/receipts - Generate a receipt for a successful purchase
 */
export const POST = asyncHandler(async (req: NextRequest) => {
    await requireAdmin()

    const dto = generateReceiptSchema.safeParse(await req.json().catch(() => null))
    if (!dto.success) throw AppError.validationError('paymentTokenId is required')

    const useCase = container.get(GenerateReceiptUseCase)
    const receipt =
        dto.data.format === 'pdf'
            ? await useCase.createPdf(dto.data.paymentTokenId)
            : await useCase.execute(dto.data.paymentTokenId)
    return NextResponse.json(receipt)
})
