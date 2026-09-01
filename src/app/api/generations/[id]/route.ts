import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { DeleteGenerationUseCase } from '@/entities/generation/api/server/use-cases/delete-generation.usecase'
import { AppError } from '@/shared/errors/app-error'

export async function DELETE(
    _request: NextRequest,
    context: { params: Promise<{ id: string }> },
) {
    try {
        const session = await getSession()
        if (!session?.user?.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { id } = await context.params
        if (!id) {
            return NextResponse.json({ error: 'Missing generation id' }, { status: 400 })
        }

        const useCase = container.get(DeleteGenerationUseCase)
        await useCase.execute(session.user.id, id)

        return new NextResponse(null, { status: 204 })
    } catch (error) {
        if (error instanceof AppError) {
            return NextResponse.json({ error: error.message }, { status: error.statusCode })
        }

        console.error('Delete generation error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
