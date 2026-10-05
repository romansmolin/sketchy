import { ProjectChatPage } from '@/views/editor-page'

export default async function ProjectChatRoutePage({
    params,
}: {
    params: Promise<{ projectId: string }>
}) {
    const { projectId } = await params
    return <ProjectChatPage projectId={projectId} />
}
