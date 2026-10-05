'use client'

import { ImageIcon, Loader2, Paperclip, SendHorizontal, X } from 'lucide-react'
import { useEffect, useMemo, useState, type MutableRefObject, type ReactNode } from 'react'
import { useDropzone, type FileRejection } from 'react-dropzone'
import { toast } from 'sonner'
import { prepareImageUpload, uploadErrorMessage } from '@/shared/lib/upload/prepare-image-upload'
import {
    IMAGE_UPLOAD_ACCEPT,
    IMAGE_UPLOAD_HINT,
    UNSUPPORTED_IMAGE_MESSAGE,
    validateImageUploadSize,
} from '@/shared/lib/upload/upload-formats'
import { Button } from '@/shared/ui/button'
import { createProject } from '../api/client/services/project.service'

const EXAMPLES = ['Remove the person in the background', 'Make the sky more dramatic', 'Make this look like golden hour']

interface NewChatComposerProps {
    /** The session exists; `prompt` is the (trimmed, maybe empty) first request. */
    onCreated: (projectId: string, prompt: string) => void
    /** Price shown on the send button (injected by the page). */
    sendAdornment?: (hasPrompt: boolean) => ReactNode
    /** Receives the "attach photo" function, for triggers outside the composer. */
    openRef?: MutableRefObject<(() => void) | null>
}

/**
 * Empty chat: drop or attach a photo anywhere on this screen, optionally type a request, send.
 * Sending creates the session; the page takes it from there.
 */
export function NewChatComposer({ onCreated, sendAdornment, openRef }: NewChatComposerProps) {
    const [file, setFile] = useState<File | null>(null)
    const [prompt, setPrompt] = useState('')
    const [sending, setSending] = useState(false)
    const [preparing, setPreparing] = useState(false)
    const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
    useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview])

    const onDropRejected = (rejections: FileRejection[]) => {
        const error = rejections[0]?.errors?.[0]
        if (!error) return
        if (error.code === 'file-invalid-type') toast.error(UNSUPPORTED_IMAGE_MESSAGE)
        else toast.error(error.message)
    }

    // Prepared on attach, so the preview can show it (a DNG becomes a JPEG here).
    const attach = async (picked: File) => {
        setPreparing(true)
        try {
            setFile(await prepareImageUpload(picked))
        } catch (error) {
            toast.error(uploadErrorMessage(error))
        } finally {
            setPreparing(false)
        }
    }

    const dropzone = useDropzone({
        onDrop: (accepted) => void (accepted[0] && attach(accepted[0])),
        onDropRejected,
        accept: IMAGE_UPLOAD_ACCEPT,
        validator: validateImageUploadSize,
        multiple: false,
        // The whole screen is a drop target; clicks and keys belong to the composer.
        noClick: true,
        noKeyboard: true,
        disabled: sending || preparing,
    })

    const { open } = dropzone
    useEffect(() => {
        if (!openRef) return
        openRef.current = open
        return () => {
            openRef.current = null
        }
    }, [openRef, open])

    const trimmed = prompt.trim()

    const send = async () => {
        if (!file || sending) return
        setSending(true)
        try {
            const { project } = await createProject(file)
            onCreated(project.id, trimmed)
        } catch (error) {
            toast.error(uploadErrorMessage(error))
            setSending(false)
        }
    }

    return (
        <div
            {...dropzone.getRootProps()}
            data-testid="editor-upload-dropzone"
            className="relative flex min-h-0 min-w-0 flex-1 flex-col"
        >
            <input {...dropzone.getInputProps()} />
            {dropzone.isDragActive ? (
                <div className="pointer-events-none absolute inset-3 z-10 flex items-center justify-center rounded-2xl border-2 border-dashed border-primary bg-accent/80 text-sm font-medium">
                    Drop the photo to attach it
                </div>
            ) : null}

            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-y-auto p-6 text-center">
                <h1 className="text-3xl font-semibold text-balance">Edit photos by asking.</h1>
                <p className="max-w-md text-muted-foreground">
                    Attach a photo, describe the change, and AI edits it for you.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                    {EXAMPLES.map((example) => (
                        <button
                            key={example}
                            type="button"
                            onClick={() => setPrompt(example)}
                            className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
                            data-testid="new-chat-example"
                        >
                            {example}
                        </button>
                    ))}
                </div>
            </div>

            <div className="shrink-0 p-4">
                <div
                    className="mx-auto w-full max-w-3xl rounded-2xl border border-border bg-background p-3 shadow-sm"
                    data-testid="new-chat-composer"
                >
                    {file && preview ? (
                        <div
                            className="mb-2 inline-flex max-w-full items-center gap-2 rounded-lg border border-border p-1 pr-2"
                            data-testid="new-chat-photo"
                        >
                            <img src={preview} alt="" className="size-12 rounded-md object-cover" />
                            <span className="min-w-0 truncate text-xs">{file.name}</span>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label="Remove photo"
                                disabled={sending}
                                onClick={() => setFile(null)}
                            >
                                <X />
                            </Button>
                        </div>
                    ) : null}
                    <div className="flex items-end gap-2">
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Attach photo"
                            disabled={sending}
                            onClick={dropzone.open}
                            data-testid="new-chat-attach"
                        >
                            {file ? <ImageIcon /> : <Paperclip />}
                        </Button>
                        <textarea
                            rows={1}
                            value={prompt}
                            maxLength={2000}
                            disabled={sending}
                            onChange={(event) => setPrompt(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' && !event.shiftKey) {
                                    event.preventDefault()
                                    void send()
                                }
                            }}
                            placeholder={file ? 'Describe the change (optional)…' : 'Describe the change…'}
                            className="max-h-40 min-h-9 flex-1 resize-none bg-transparent px-1 py-2 text-sm outline-none placeholder:text-muted-foreground"
                            data-testid="new-chat-prompt"
                        />
                        <Button type="button" disabled={!file || sending || preparing} onClick={() => void send()} data-testid="new-chat-send">
                            {sending ? <Loader2 className="animate-spin" /> : <SendHorizontal />}
                            {trimmed ? 'Send' : 'Start'}
                            {sendAdornment?.(trimmed.length > 0)}
                        </Button>
                    </div>
                    {file ? null : (
                        <p className="mt-2 text-xs text-muted-foreground" data-testid="new-chat-hint">
                            Attach a photo to start · {IMAGE_UPLOAD_HINT} · or drop it anywhere
                        </p>
                    )}
                </div>
            </div>
        </div>
    )
}
