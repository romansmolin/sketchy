import { after, NextRequest, NextResponse } from 'next/server'
import { asyncHandler } from '@/shared/http/async-handler'
import { container } from '@/shared/lib/di/container.server'
import { getSession } from '@/shared/lib/auth/get-session'
import { AppError } from '@/shared/errors/app-error'
import { createDemoReportSchema } from '@/entities/admin/api/server/contracts/admin.schemas'
import { DemoReportUseCase } from '@/entities/admin/api/server/use-cases/demo-report.usecase'

/**
 * POST /api/admin/demo-report - starts rendering the demo PDF and returns the job id at once.
 * Open to any signed-in user (it only renders caller-supplied sample rows, always marked
 * as demo data); poll GET /api/admin/demo-report/[id] for the result.
 */
export const POST = asyncHandler(async (req: NextRequest) => {
    const session = await getSession()
    if (!session?.user?.id) throw AppError.authenticationError()

    const dto = createDemoReportSchema.safeParse(await req.json().catch(() => null))
    if (!dto.success) throw AppError.validationError('Invalid demo report data')

    const useCase = container.get(DemoReportUseCase)
    const id = await useCase.create(session.user.id)
    after(() => useCase.render(id, dto.data))

    return NextResponse.json({ id }, { status: 202 })
})
