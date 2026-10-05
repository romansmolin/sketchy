import { NextRequest, NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { GetProjectCanvasUseCase } from '@/entities/canvas/api/server/use-cases/get-project-canvas.usecase'
import { SaveProjectCanvasUseCase } from '@/entities/canvas/api/server/use-cases/save-project-canvas.usecase'
import { saveProjectCanvasSchema } from '@/entities/canvas/api/server/contracts/save-project-canvas.dto'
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

export async function GET(_request: NextRequest, context: RouteContext) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { id } = await context.params

        const useCase = container.get(GetProjectCanvasUseCase)
        const result = await useCase.execute(session.user.id, id)

        return NextResponse.json(result)
    } catch (error) {
        return errorResponse(error, 'Get canvas')
    }
}

export async function PUT(request: NextRequest, context: RouteContext) {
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

        const dto = saveProjectCanvasSchema.parse(body)

        const useCase = container.get(SaveProjectCanvasUseCase)
        // Legacy single-canvas API: targets the project's primary canvas.
        const document = await useCase.execute(session.user.id, id, null, { document: dto.document })

        return NextResponse.json({ document })
    } catch (error) {
        return errorResponse(error, 'Save canvas')
    }
}
