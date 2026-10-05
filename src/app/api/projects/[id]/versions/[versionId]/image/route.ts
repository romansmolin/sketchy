import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { GetProjectUseCase } from '@/entities/edit-project/api/server/use-cases/get-project.usecase'
import { AppError } from '@/shared/errors/app-error'

/**
 * Same-origin proxy for a project version's image. The S3 bucket sends no CORS
 * headers, so the canvas loads images through here to stay untainted (export).
 * Versions are immutable, so the response is cached for good (per user).
 */
export async function GET(
    _request: NextRequest,
    context: { params: Promise<{ id: string; versionId: string }> },
) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { id, versionId } = await context.params

        const { versions } = await container.get(GetProjectUseCase).execute(session.user.id, id)
        const version = versions.find(
            (v) => v.id === versionId && v.status === 'completed' && v.imageUrl,
        )
        if (!version?.imageUrl) {
            return NextResponse.json({ error: 'Version not found' }, { status: 404 })
        }

        const upstream = await fetch(version.imageUrl)
        if (!upstream.ok || !upstream.body) {
            return NextResponse.json({ error: 'Failed to fetch the image' }, { status: 502 })
        }

        const headers: Record<string, string> = {
            'Content-Type': upstream.headers.get('content-type') ?? 'image/png',
            'Cache-Control': 'private, max-age=31536000, immutable',
        }
        const length = upstream.headers.get('content-length')
        if (length) headers['Content-Length'] = length

        return new NextResponse(upstream.body, { status: 200, headers })
    } catch (error) {
        if (error instanceof AppError) {
            return NextResponse.json({ error: error.message }, { status: error.statusCode })
        }
        console.error('Version image route error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
