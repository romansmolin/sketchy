import { NextRequest, NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { RemoveBackgroundUseCase } from '@/entities/canvas/api/server/use-cases/remove-background.usecase'
import { removeBackgroundSchema } from '@/entities/canvas/api/server/contracts/remove-background.dto'
import { AppError } from '@/shared/errors/app-error'

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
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

        const dto = removeBackgroundSchema.parse(body)

        const result = await container
            .get(RemoveBackgroundUseCase)
            .execute(session.user.id, id, dto.versionId)
        return NextResponse.json(result, { status: 201 })
    } catch (error) {
        if (error instanceof ZodError) {
            return NextResponse.json(
                { error: error.issues[0]?.message ?? 'Invalid request' },
                { status: 400 },
            )
        }
        if (error instanceof AppError) {
            return NextResponse.json({ error: error.message }, { status: error.statusCode })
        }
        console.error('Canvas remove background route error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
