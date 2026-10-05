import { redirect } from 'next/navigation'

// Old `/editor/{id}` links and bookmarks land on the Chat tab.
export default async function EditorProjectRoutePage({
    params,
}: {
    params: Promise<{ projectId: string }>
}) {
    const { projectId } = await params
    redirect(`/editor/${projectId}/chat`)
}
