import { EditorWorkspacePage } from '@/views/editor-page'

export default async function EditorProjectRoutePage({
    params,
}: {
    params: Promise<{ projectId: string }>
}) {
    const { projectId } = await params
    return <EditorWorkspacePage projectId={projectId} />
}
