import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getSocialTool } from '@/features/social-tools'
import { SocialToolStartPage } from '@/views/social-tool-start-page'

type PageProps = { params: Promise<{ tool: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const tool = getSocialTool((await params).tool)
    return { title: tool?.title ?? 'Tools' }
}

export default async function SocialToolStartRoutePage({ params }: PageProps) {
    const tool = getSocialTool((await params).tool)
    if (!tool) notFound()
    return <SocialToolStartPage tool={tool} />
}
