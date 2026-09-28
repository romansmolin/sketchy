import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { CreateCollageProjectUseCase } from '@/entities/edit-project/api/server/use-cases/create-collage-project.usecase'
import { AppError } from '@/shared/errors/app-error'

const MAX_SIZE = 5 * 1024 * 1024 // 5MB per photo

const handleError = (error: unknown) => {
    if (error instanceof AppError) {
        return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error('Collage route error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
}

export async function POST(request: NextRequest) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const formData = await request.formData()
        const prompt = String(formData.get('prompt') ?? '')
        const uploaded = formData.getAll('files').filter((entry): entry is File => entry instanceof File)

        for (const file of uploaded) {
            if (file.size > MAX_SIZE) {
                return NextResponse.json({ error: 'File too large (max 5MB per photo)' }, { status: 400 })
            }
        }

        const files = await Promise.all(
            uploaded.map(async (file) => ({
                buffer: Buffer.from(await file.arrayBuffer()),
                mimeType: file.type || 'image/png',
            })),
        )

        const useCase = container.get(CreateCollageProjectUseCase)
        const result = await useCase.execute(session.user.id, { files, prompt })

        return NextResponse.json(result, { status: 201 })
    } catch (error) {
        return handleError(error)
    }
}
