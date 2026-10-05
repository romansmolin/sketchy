'use client'

import { useCallback, useEffect, useState, type CSSProperties, type MutableRefObject, type ReactNode } from 'react'
import { useDropzone, type FileRejection } from 'react-dropzone'
import { Upload, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/shared/lib/css/utils'
import { prepareImageUpload, uploadErrorMessage } from '@/shared/lib/upload/prepare-image-upload'
import {
    IMAGE_UPLOAD_ACCEPT,
    IMAGE_UPLOAD_HINT,
    UNSUPPORTED_IMAGE_MESSAGE,
    validateImageUploadSize,
} from '@/shared/lib/upload/upload-formats'
import { createProject } from '../api/client/services/project.service'

type UploadDropzoneProps = {
    onUploaded: (projectId: string) => void
    /** Replaces the default frame classes (e.g. to shape the zone like an artboard). */
    className?: string
    style?: CSSProperties
    /** Idle content; the uploading state is always the spinner. */
    children?: ReactNode
    /** Receives the "open file picker" function, for triggers outside the zone. */
    openRef?: MutableRefObject<(() => void) | null>
}

export function UploadDropzone({ onUploaded, className, style, children, openRef }: UploadDropzoneProps) {
    const [isUploading, setIsUploading] = useState(false)

    const onDrop = useCallback(
        async (accepted: File[]) => {
            const file = accepted[0]
            if (!file || isUploading) return

            setIsUploading(true)
            try {
                const upload = await prepareImageUpload(file)
                const { project } = await createProject(upload)
                onUploaded(project.id)
            } catch (error) {
                toast.error(uploadErrorMessage(error))
                setIsUploading(false)
            }
        },
        [isUploading, onUploaded],
    )

    const onDropRejected = useCallback((rejections: FileRejection[]) => {
        const error = rejections[0]?.errors?.[0]
        if (!error) return
        if (error.code === 'file-invalid-type') {
            toast.error(UNSUPPORTED_IMAGE_MESSAGE)
            return
        }
        toast.error(error.message)
    }, [])

    const dropzone = useDropzone({
        onDrop,
        onDropRejected,
        accept: IMAGE_UPLOAD_ACCEPT,
        validator: validateImageUploadSize,
        multiple: false,
        disabled: isUploading,
    })

    const { open } = dropzone
    useEffect(() => {
        if (!openRef) return
        openRef.current = open
        return () => {
            openRef.current = null
        }
    }, [openRef, open])

    return (
        <div
            {...dropzone.getRootProps()}
            data-testid="editor-upload-dropzone"
            style={style}
            className={cn(
                'flex cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed text-center transition-colors',
                className ?? 'min-h-[280px] p-12',
                dropzone.isDragActive ? 'border-primary bg-accent' : 'border-border hover:bg-muted/60',
            )}
        >
            <input {...dropzone.getInputProps()} />
            {isUploading ? (
                <>
                    <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">Uploading...</p>
                </>
            ) : children ? (
                children
            ) : (
                <>
                    <Upload className="h-10 w-10 text-muted-foreground" />
                    <div>
                        <p className="text-lg font-medium">Drop a photo here</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            or click to choose · {IMAGE_UPLOAD_HINT}
                        </p>
                    </div>
                </>
            )}
        </div>
    )
}
