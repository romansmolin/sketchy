'use client'

import { useCallback, useState } from 'react'
import { useDropzone, type FileRejection } from 'react-dropzone'
import { Upload, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/shared/api/client/api-error-message'
import { resizeImageForUpload } from '@/shared/lib/upload/resize-image'
import { createProject } from '../api/client/services/project.service'

const MAX_FILE_SIZE = 5 * 1024 * 1024

type UploadDropzoneProps = {
    onUploaded: (projectId: string) => void
}

export function UploadDropzone({ onUploaded }: UploadDropzoneProps) {
    const [isUploading, setIsUploading] = useState(false)

    const onDrop = useCallback(
        async (accepted: File[]) => {
            const file = accepted[0]
            if (!file || isUploading) return

            setIsUploading(true)
            try {
                const upload = await resizeImageForUpload(file)
                const { project } = await createProject(upload)
                onUploaded(project.id)
            } catch (error) {
                toast.error(apiErrorMessage(error) ?? 'Upload failed')
                setIsUploading(false)
            }
        },
        [isUploading, onUploaded],
    )

    const onDropRejected = useCallback((rejections: FileRejection[]) => {
        const error = rejections[0]?.errors?.[0]
        if (!error) return
        if (error.code === 'file-too-large') {
            toast.error('File too large (max 5MB)')
            return
        }
        if (error.code === 'file-invalid-type') {
            toast.error('Unsupported format. Use PNG or JPEG')
            return
        }
        toast.error(error.message)
    }, [])

    const dropzone = useDropzone({
        onDrop,
        onDropRejected,
        accept: { 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'] },
        multiple: false,
        maxSize: MAX_FILE_SIZE,
        disabled: isUploading,
    })

    return (
        <div
            {...dropzone.getRootProps()}
            data-testid="editor-upload-dropzone"
            className={`flex min-h-[280px] cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed p-12 text-center transition-colors ${
                dropzone.isDragActive
                    ? 'border-neutral-400 bg-neutral-900'
                    : 'border-neutral-700 hover:bg-neutral-900/60'
            }`}
        >
            <input {...dropzone.getInputProps()} />
            {isUploading ? (
                <>
                    <Loader2 className="h-10 w-10 animate-spin text-neutral-400" />
                    <p className="text-sm text-neutral-400">Uploading...</p>
                </>
            ) : (
                <>
                    <Upload className="h-10 w-10 text-neutral-500" />
                    <div>
                        <p className="text-lg font-medium">Drop a photo here</p>
                        <p className="mt-1 text-sm text-neutral-400">
                            or click to choose · PNG, JPEG (max 5MB)
                        </p>
                    </div>
                </>
            )}
        </div>
    )
}
