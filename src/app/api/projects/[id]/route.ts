import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { GetProjectUseCase } from '@/entities/edit-project/api/server/use-cases/get-project.usecase'
import { DeleteProjectUseCase } from '@/entities/edit-project/api/server/use-cases/delete-project.usecase'
import { AppError } from '@/shared/errors/app-error'

const handleError = (error: unknown) => {
    if (error instanceof AppError) {
        return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error('Project route error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
}

export async function GET(
    _request: NextRequest,
    context: { params: Promise<{ id: string }> },
) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { id } = await context.params
        const useCase = container.get(GetProjectUseCase)
        const result = await useCase.execute(session.user.id, id)

        return NextResponse.json(result)
    } catch (error) {
        return handleError(error)
    }
}

export async function DELETE(
    _request: NextRequest,
    context: { params: Promise<{ id: string }> },
) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { id } = await context.params
        const useCase = container.get(DeleteProjectUseCase)
        await useCase.execute(session.user.id, id)

        return new NextResponse(null, { status: 204 })
    } catch (error) {
        return handleError(error)
    }
}
