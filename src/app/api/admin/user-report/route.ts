import { NextRequest, NextResponse } from 'next/server'
import { asyncHandler } from '@/shared/http/async-handler'
import { container } from '@/shared/lib/di/container.server'
import { requireAdmin } from '@/shared/lib/auth/require-admin'
import { AppError } from '@/shared/errors/app-error'
import { getUserActivitySchema } from '@/entities/admin/api/server/contracts/admin.schemas'
import { GetUserActivityUseCase } from '@/entities/admin/api/server/use-cases/get-user-activity.usecase'

/**
 * POST /api/admin/user-report - PDF report of a user's stored activity.
 * POST rather than GET keeps the customer's email out of URLs and access logs.
 */
export const POST = asyncHandler(async (req: NextRequest) => {
    await requireAdmin()

    const dto = getUserActivitySchema.safeParse(await req.json().catch(() => null))
    if (!dto.success) throw AppError.validationError('A valid email is required')

    const report = await container.get(GetUserActivityUseCase).createReportPdf(dto.data.email)
    return NextResponse.json(report)
})
