import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { ChargeCanvasHdExportUseCase } from '@/entities/canvas/api/server/use-cases/charge-canvas-hd-export.usecase'
import { AppError } from '@/shared/errors/app-error'

/** Charges for an HD export rendered in the browser (client-trust gating). */
export async function POST(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { id } = await context.params

        const result = await container.get(ChargeCanvasHdExportUseCase).execute(session.user.id, id)
        return NextResponse.json(result)
    } catch (error) {
        if (error instanceof AppError) {
            return NextResponse.json({ error: error.message }, { status: error.statusCode })
        }
        console.error('Canvas HD export route error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
