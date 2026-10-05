'use client'

import { useRouter } from 'next/navigation'
import { Suspense, useCallback } from 'react'
import { useCreditBalance } from '@/features/credit-balance'
import {
    EditorChat,
    EditorWorkspace,
    SessionsPanel,
    SessionsToggle,
    useEditor,
    useInitialPrompt,
} from '@/features/photo-editor'
import { EDIT_COST_CREDITS } from '@/shared/config/edit-pricing.config'

type ProjectChatPageProps = {
    projectId: string
}

function ChatLoading() {
    return (
        <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
            Loading...
        </div>
    )
}

/** AI Chat tab of the project workspace. Chat state lives here, not in the shared layout. */
export const ProjectChatPage = (props: ProjectChatPageProps) => (
    // useSearchParams (first request hand-off) needs a Suspense boundary.
    <Suspense fallback={<ChatLoading />}>
        <ProjectChatPageContent {...props} />
    </Suspense>
)

const ProjectChatPageContent = ({ projectId }: ProjectChatPageProps) => {
    const router = useRouter()
    const { balance, refreshBalance } = useCreditBalance()
    const editor = useEditor(projectId, { onAfterEdit: refreshBalance })
    const { sendPrompt } = editor
    const sendInitialPrompt = useCallback((prompt: string) => void sendPrompt(prompt), [sendPrompt])

    // A new chat hands its first request over as ?prompt=; send it once the photo is loaded.
    useInitialPrompt({
        ready: !editor.isLoading && !editor.error && editor.activeVersion !== null,
        send: sendInitialPrompt,
    })

    if (editor.error) {
        return (
            <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
                {editor.error}
            </div>
        )
    }

    if (editor.isLoading) return <ChatLoading />

    return (
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
            {/* Below lg the sessions open from this bar; it never covers the photo toolbar. */}
            <div className="flex shrink-0 justify-end border-b border-border px-2 py-1.5 lg:hidden">
                <SessionsToggle activeProjectId={projectId} />
            </div>
            {/* Phone: photo on top, conversation below. Desktop: side by side. Sessions on the right (lg+). */}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col md:flex-row">
                <EditorWorkspace
                    versions={editor.versions}
                    rootVersion={editor.rootVersion}
                    activeVersion={editor.activeVersion}
                    onSelectVersion={editor.selectVersion}
                    onUndo={editor.undo}
                    onRedo={editor.redo}
                    canUndo={editor.canUndo}
                    canRedo={editor.canRedo}
                    onDownload={editor.download}
                    // Chat → Canvas hand-off is URL-only: the Canvas page adds `?add={versionId}` as an image.
                    onOpenInCanvas={(versionId) =>
                        router.push(
                            `/editor/${projectId}/canvas?add=${encodeURIComponent(versionId)}`,
                        )
                    }
                />
                <EditorChat
                    versions={editor.versions}
                    pendingPrompt={editor.pendingPrompt}
                    isEditing={editor.isEditing}
                    balance={balance}
                    canAfford={balance >= EDIT_COST_CREDITS}
                    insufficientOpen={editor.insufficientOpen}
                    onCloseInsufficient={editor.closeInsufficient}
                    onSend={editor.sendPrompt}
                />
            </div>
            <SessionsPanel activeProjectId={projectId} />
        </div>
    )
}
