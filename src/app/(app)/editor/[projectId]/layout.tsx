import type { Metadata } from 'next'
import { ProjectWorkspaceLayout } from '@/widgets/project-workspace'

export const metadata: Metadata = { title: 'Photo editor' }

export default async function ProjectWorkspaceRouteLayout({
    children,
    params,
}: Readonly<{
    children: React.ReactNode
    params: Promise<{ projectId: string }>
}>) {
    const { projectId } = await params
    return <ProjectWorkspaceLayout projectId={projectId}>{children}</ProjectWorkspaceLayout>
}
