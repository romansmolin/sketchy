import { NextRequest, NextResponse } from 'next/server'
import { asyncHandler } from '@/shared/http/async-handler'
import { container } from '@/shared/lib/di/container.server'
import { getSession } from '@/shared/lib/auth/get-session'
import { AppError } from '@/shared/errors/app-error'
import { DemoReportUseCase } from '@/entities/admin/api/server/use-cases/demo-report.usecase'

/** GET /api/admin/demo-report/[id] - job status, with the PDF once completed. */
export const GET = asyncHandler(async (_req: NextRequest, context) => {
    const session = await getSession()
    if (!session?.user?.id) throw AppError.authenticationError()

    const id = (await context?.params)?.id
    if (!id) throw AppError.validationError('Report id is required')

    return NextResponse.json(await container.get(DemoReportUseCase).getStatus(id, session.user.id))
})
