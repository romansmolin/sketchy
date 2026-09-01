import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { ProcessGenerationUseCase } from '@/entities/generation/api/server/use-cases/process-generation.usecase'
import { GetGenerationsUseCase } from '@/entities/generation/api/server/use-cases/get-generations.usecase'
import { AppError } from '@/shared/errors/app-error'
import {
    isGenerationStyleId,
    type GenerationStyleId,
} from '@/shared/config/generation-styles'

export async function POST(request: NextRequest) {
    try {
        const session = await getSession()

        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const formData = await request.formData()

        const file = formData.get('file') as File
        const style = formData.get('style') as string

        if (!file) return NextResponse.json({ error: 'File is required' }, { status: 400 })

        if (!style || !isGenerationStyleId(style))
            return NextResponse.json({ error: 'Invalid style' }, { status: 400 })

        const MAX_SIZE = 5 * 1024 * 1024 // 5MB

        if (file.size > MAX_SIZE)
            return NextResponse.json({ error: 'File too large (max 5MB)' }, { status: 400 })

        const arrayBuffer = await file.arrayBuffer()
        const fileBuffer = Buffer.from(arrayBuffer)

        const useCase = container.get(ProcessGenerationUseCase)

        const result = await useCase.execute({
            userId: session.user.id,
            fileBuffer,
            filename: file.name,
            style: style as GenerationStyleId,
            mimeType: file.type || 'image/png',
        })

        return NextResponse.json(
            {
                id: result.id,
                message: 'Generation completed successfully',
            },
            { status: 201 },
        )
    } catch (error: unknown) {
        console.error('Generation error:', error)

        if (error instanceof AppError) {
            return NextResponse.json({ error: error.message }, { status: error.statusCode })
        }

        if (error instanceof Error) {
            return NextResponse.json(
                { error: error.message || 'Internal server error' },
                { status: 500 },
            )
        }

        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}

export async function GET(request: NextRequest) {
    try {
        const session = await getSession()
        if (!session?.user?.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { searchParams } = new URL(request.url)
        const limit = parseInt(searchParams.get('limit') || '10', 10)

        const useCase = container.get(GetGenerationsUseCase)
        const generations = await useCase.execute(session.user.id, limit)

        return NextResponse.json({ generations })
    } catch (error: unknown) {
        console.error('Get generations error:', error)

        if (error instanceof Error) {
            return NextResponse.json(
                { error: error.message || 'Internal server error' },
                { status: 500 },
            )
        }
    }
}
