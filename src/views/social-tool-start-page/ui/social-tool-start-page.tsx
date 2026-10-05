'use client'

import { ProjectSessionList, UploadDropzone } from '@/features/photo-editor'
import { useCreditBalance } from '@/features/credit-balance'
import { useStartToolSession, type SocialToolDefinition } from '@/features/social-tools'
import { BalanceChip } from '@/widgets/tool-shell'

export function SocialToolStartPage({ tool }: { tool: SocialToolDefinition }) {
    const session = useStartToolSession(tool.id)
    const { balance, isLoaded } = useCreditBalance()

    return (
        <main
            className="container mx-auto grid gap-12 p-4 md:p-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start"
            data-testid="social-tool-start"
            data-tool={tool.id}
        >
            <div className="flex justify-end lg:col-span-2">
                <BalanceChip balance={isLoaded ? balance : null} />
            </div>
            <div className="mx-auto w-full max-w-xl space-y-8 lg:pt-8">
                <div className="space-y-2 text-center">
                    <h1 className="text-3xl font-semibold text-balance">{tool.title}</h1>
                    <p className="text-muted-foreground">{tool.description}</p>
                    <p className="text-sm font-medium" data-testid="social-tool-pricing">
                        {tool.pricing}
                    </p>
                </div>
                <UploadDropzone onUploaded={(projectId) => void session.start(projectId)} />
                {session.pending ? (
                    <p className="text-center text-sm text-muted-foreground" role="status">
                        Preparing your design…
                    </p>
                ) : null}
            </div>
            {/* Side column on wide screens: scrolls on its own so the upload stays in view. */}
            <aside className="lg:sticky lg:top-4 lg:max-h-[calc(100svh-6rem)] lg:overflow-y-auto lg:border-l lg:border-border lg:pl-6">
                <ProjectSessionList
                    title="Or use one of your photos"
                    emptyText="No photos yet"
                    onOpen={(projectId) => void session.start(projectId)}
                    compact
                />
            </aside>
        </main>
    )
}
