import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { CreateProjectUseCase } from '@/entities/edit-project/api/server/use-cases/create-project.usecase'
import { GetProjectsUseCase } from '@/entities/edit-project/api/server/use-cases/get-projects.usecase'
import { AppError } from '@/shared/errors/app-error'

const MAX_SIZE = 5 * 1024 * 1024 // 5MB

const handleError = (error: unknown) => {
    if (error instanceof AppError) {
        return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error('Projects route error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
}

export async function POST(request: NextRequest) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const formData = await request.formData()
        const file = formData.get('file') as File

        if (!file) return NextResponse.json({ error: 'File is required' }, { status: 400 })
        if (file.size > MAX_SIZE)
            return NextResponse.json({ error: 'File too large (max 5MB)' }, { status: 400 })

        const fileBuffer = Buffer.from(await file.arrayBuffer())

        const useCase = container.get(CreateProjectUseCase)
        const result = await useCase.execute(session.user.id, {
            fileBuffer,
            filename: file.name,
        })

        return NextResponse.json(result, { status: 201 })
    } catch (error) {
        return handleError(error)
    }
}

export async function GET(request: NextRequest) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { searchParams } = new URL(request.url)
        const limit = parseInt(searchParams.get('limit') || '20', 10)

        const useCase = container.get(GetProjectsUseCase)
        const projects = await useCase.execute(session.user.id, limit)

        return NextResponse.json({ projects })
    } catch (error) {
        return handleError(error)
    }
}
