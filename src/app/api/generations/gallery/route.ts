import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { GetGalleryUseCase } from '@/entities/generation/api/server/use-cases/get-gallery.usecase'

/**
 * GET /api/generations/gallery - Get user's completed generations for gallery
 */
export async function GET(request: NextRequest) {
    try {
        const session = await getSession()
        if (!session?.user?.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { searchParams } = new URL(request.url)
        const limitParam = searchParams.get('limit')
        const offsetParam = searchParams.get('offset')

        const limit = limitParam ? Number.parseInt(limitParam, 10) : 20
        const offset = offsetParam ? Number.parseInt(offsetParam, 10) : 0

        if (!Number.isFinite(limit) || limit <= 0 || !Number.isFinite(offset) || offset < 0) {
            return NextResponse.json({ error: 'Invalid pagination' }, { status: 400 })
        }

        const useCase = container.get(GetGalleryUseCase)
        const generations = await useCase.execute(session.user.id, limit, offset)

        return NextResponse.json({ generations })
    } catch (error: any) {
        console.error('Get gallery error:', error)
        return NextResponse.json(
            { error: error.message || 'Internal server error' },
            { status: 500 },
        )
    }
}
