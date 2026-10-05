import { NextRequest, NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { SaveProjectCanvasUseCase } from '@/entities/canvas/api/server/use-cases/save-project-canvas.usecase'
import { DeleteProjectCanvasUseCase } from '@/entities/canvas/api/server/use-cases/delete-project-canvas.usecase'
import { saveCanvasSchema } from '@/entities/canvas/api/server/contracts/project-canvases.dto'
import { AppError } from '@/shared/errors/app-error'

type RouteContext = { params: Promise<{ id: string; canvasId: string }> }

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

export async function PUT(request: NextRequest, context: RouteContext) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { id, canvasId } = await context.params

        let body: unknown
        try {
            body = await request.json()
        } catch {
            return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 })
        }

        const dto = saveCanvasSchema.parse(body)

        const useCase = container.get(SaveProjectCanvasUseCase)
        const document = await useCase.execute(session.user.id, id, canvasId, dto)

        return NextResponse.json({ document })
    } catch (error) {
        return errorResponse(error, 'Save canvas')
    }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { id, canvasId } = await context.params

        const useCase = container.get(DeleteProjectCanvasUseCase)
        await useCase.execute(session.user.id, id, canvasId)

        return new NextResponse(null, { status: 204 })
    } catch (error) {
        return errorResponse(error, 'Delete canvas')
    }
}
