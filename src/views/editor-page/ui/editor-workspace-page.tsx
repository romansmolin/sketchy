'use client'

import { useCreditBalance } from '@/features/credit-balance'
import {
    EditorChat,
    EditorSidebar,
    EditorWorkspace,
    useEditor,
} from '@/features/photo-editor'
import { EDIT_COST_CREDITS } from '@/shared/config/edit-pricing.config'

type EditorWorkspacePageProps = {
    projectId: string
}

export const EditorWorkspacePage = ({ projectId }: EditorWorkspacePageProps) => {
    const { balance, refreshBalance } = useCreditBalance()
    const editor = useEditor(projectId, { onAfterEdit: refreshBalance })

    if (editor.error) {
        return (
            <div className="flex min-h-screen items-center justify-center text-sm text-neutral-400">
                {editor.error}
            </div>
        )
    }

    return (
        <div className="flex min-h-screen">
            <EditorSidebar activeProjectId={projectId} balance={balance} />
            {editor.isLoading ? (
                <div className="flex flex-1 items-center justify-center text-sm text-neutral-500">
                    Loading...
                </div>
            ) : (
                <>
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
                    />
                    <EditorChat
                        versions={editor.versions}
                        pendingPrompt={editor.pendingPrompt}
                        isEditing={editor.isEditing}
                        canAfford={balance >= EDIT_COST_CREDITS}
                        insufficientOpen={editor.insufficientOpen}
                        onCloseInsufficient={editor.closeInsufficient}
                        onSend={editor.sendPrompt}
                    />
                </>
            )}
        </div>
    )
}
