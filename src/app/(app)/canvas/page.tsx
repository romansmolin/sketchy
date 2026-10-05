import type { Metadata } from 'next'
import { CanvasHomePage } from '@/views/canvas-home-page'

export const metadata: Metadata = { title: 'Canvas' }

export default function CanvasRoutePage() {
    return <CanvasHomePage />
}
