import type { Metadata } from 'next'
import { EditorHomePage } from '@/views/editor-page'

export const metadata: Metadata = { title: 'AI Chat' }

export default function EditorRoutePage() {
    return <EditorHomePage />
}
