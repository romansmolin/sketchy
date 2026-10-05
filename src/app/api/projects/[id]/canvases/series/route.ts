import { NextRequest, NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { GenerateCreativeSeriesUseCase } from '@/entities/canvas/api/server/use-cases/generate-creative-series.usecase'
import { generateCreativeSeriesSchema } from '@/entities/canvas/api/server/contracts/project-canvases.dto'
import { AppError } from '@/shared/errors/app-error'

type RouteContext = { params: Promise<{ id: string }> }

function errorResponse(error: unknown, label: string) {
    if (error instanceof ZodError) {
        return NextResponse.json(
            { error: error.issues[0]?.message ?? 'Invalid request' },
            { status: 400 },
        )
    }
    if (error instanceof AppError) {
        return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error(`${label} route error:`, error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
}

/** Paid: creates one canvas per requested format from a project image. Idempotent by requestId. */
export async function POST(request: NextRequest, context: RouteContext) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { id } = await context.params

        let body: unknown
        try {
            body = await request.json()
        } catch {
            return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 })
        }

        const dto = generateCreativeSeriesSchema.parse(body)

        const useCase = container.get(GenerateCreativeSeriesUseCase)
        const result = await useCase.execute(session.user.id, id, dto)

        return NextResponse.json(result, { status: 201 })
    } catch (error) {
        return errorResponse(error, 'Creative series')
    }
}
