import { ProjectCanvasPage } from '@/views/project-canvas-page'

export default async function ProjectCanvasRoutePage({
    params,
}: {
    params: Promise<{ projectId: string }>
}) {
    const { projectId } = await params
    return <ProjectCanvasPage projectId={projectId} />
}
