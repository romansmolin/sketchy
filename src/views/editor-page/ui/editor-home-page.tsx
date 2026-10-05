'use client'

import { useRouter } from 'next/navigation'
import { useRef } from 'react'
import { initialPromptHref, NewChatComposer, SessionsPanel, SessionsToggle } from '@/features/photo-editor'
import { EDIT_COST_CREDITS } from '@/shared/config/edit-pricing.config'
import { PriceTag } from '@/widgets/tool-shell'

/** AI Chat home: an empty chat (photo + request) with past sessions on the right. */
export const EditorHomePage = () => {
    const router = useRouter()
    const openPickerRef = useRef<(() => void) | null>(null)
    // On this page "New chat" means: attach the photo for the empty chat.
    const onNewHere = () => openPickerRef.current?.()

    return (
        <div className="flex h-svh min-h-0 overflow-hidden md:h-[calc(100svh-1rem)]" data-testid="new-chat">
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
                <SessionsToggle className="absolute top-3 right-3 z-10" onNewHere={onNewHere} />
                <NewChatComposer
                    onCreated={(projectId, prompt) => router.push(initialPromptHref(projectId, prompt))}
                    openRef={openPickerRef}
                    sendAdornment={(hasPrompt) => <PriceTag cost={hasPrompt ? EDIT_COST_CREDITS : 0} />}
                />
            </div>
            <SessionsPanel onNewHere={onNewHere} />
        </div>
    )
}
