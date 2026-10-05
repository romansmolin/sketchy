import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getSocialTool, isTemplateTool } from '@/features/social-tools'
import { SocialFormatsPage, TemplateToolPage } from '@/views/social-tool-page'

type PageProps = { params: Promise<{ tool: string; projectId: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    return { title: getSocialTool((await params).tool)?.title ?? 'Tools' }
}

export default async function SocialToolRoutePage({ params }: PageProps) {
    const { tool: toolId, projectId } = await params
    const tool = getSocialTool(toolId)
    if (!tool) notFound()
    return isTemplateTool(tool) ? (
        <TemplateToolPage tool={tool} projectId={projectId} />
    ) : (
        <SocialFormatsPage tool={tool} projectId={projectId} />
    )
}
