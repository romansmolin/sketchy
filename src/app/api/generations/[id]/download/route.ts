import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { GetGenerationUseCase } from '@/entities/generation/api/server/use-cases/get-generation.usecase'
import { AppError } from '@/shared/errors/app-error'

const extensionFor = (contentType: string | null): string => {
    if (contentType?.includes('jpeg')) return 'jpg'
    if (contentType?.includes('webp')) return 'webp'
    return 'png'
}

export async function GET(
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

        const generation = await container
            .get(GetGenerationUseCase)
            .execute(session.user.id, id)

        if (!generation.outputImageUrl) {
            return NextResponse.json(
                { error: 'This generation has no output image' },
                { status: 409 },
            )
        }

        const upstream = await fetch(generation.outputImageUrl)
        if (!upstream.ok || !upstream.body) {
            return NextResponse.json(
                { error: 'Failed to fetch the image' },
                { status: 502 },
            )
        }

        const contentType = upstream.headers.get('content-type')
        const filename = `sketch-${generation.style}-${generation.id}.${extensionFor(contentType)}`

        return new NextResponse(upstream.body, {
            status: 200,
            headers: {
                'Content-Type': contentType ?? 'image/png',
                'Content-Disposition': `attachment; filename="${filename}"`,
                'Cache-Control': 'private, max-age=0, no-store',
            },
        })
    } catch (error) {
        if (error instanceof AppError) {
            return NextResponse.json({ error: error.message }, { status: error.statusCode })
        }

        console.error('Download generation error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
