import { NextRequest, NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { ListProjectCanvasesUseCase } from '@/entities/canvas/api/server/use-cases/list-project-canvases.usecase'
import { CreateProjectCanvasUseCase } from '@/entities/canvas/api/server/use-cases/create-project-canvas.usecase'
import { createProjectCanvasSchema } from '@/entities/canvas/api/server/contracts/project-canvases.dto'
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

        const useCase = container.get(ListProjectCanvasesUseCase)
        const result = await useCase.execute(session.user.id, id)

        return NextResponse.json(result)
    } catch (error) {
        return errorResponse(error, 'List canvases')
    }
}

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

        const dto = createProjectCanvasSchema.parse(body)

        const useCase = container.get(CreateProjectCanvasUseCase)
        const canvas = await useCase.execute(session.user.id, id, dto)

        return NextResponse.json({ canvas }, { status: 201 })
    } catch (error) {
        return errorResponse(error, 'Create canvas')
    }
}
