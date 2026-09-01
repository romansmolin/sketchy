import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { GetProjectUseCase } from '@/entities/edit-project/api/server/use-cases/get-project.usecase'
import { AppError } from '@/shared/errors/app-error'

const extensionFor = (contentType: string | null): string => {
    if (contentType?.includes('jpeg')) return 'jpg'
    return 'png'
}

export async function GET(
    _request: NextRequest,
    context: { params: Promise<{ id: string; versionId: string }> },
) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { id, versionId } = await context.params

        const { versions } = await container.get(GetProjectUseCase).execute(session.user.id, id)
        // Number by position among COMPLETED versions so `v<n>` matches the
        // filmstrip label in editor-workspace.tsx (which ignores failed edits).
        const completed = versions.filter((v) => v.status === 'completed')
        const index = completed.findIndex((v) => v.id === versionId)
        const version = index >= 0 ? completed[index] : null

        if (!version || !version.imageUrl) {
            return NextResponse.json({ error: 'Version not found' }, { status: 404 })
        }

        const upstream = await fetch(version.imageUrl)
        if (!upstream.ok || !upstream.body) {
            return NextResponse.json({ error: 'Failed to fetch the image' }, { status: 502 })
        }

        const contentType = upstream.headers.get('content-type')
        const filename = `edit-${id}-v${index}.${extensionFor(contentType)}`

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
        console.error('Version download route error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
