'use client'

import { useRouter } from 'next/navigation'
import { useCreditBalance } from '@/features/credit-balance'
import { EditorSidebar, UploadDropzone } from '@/features/photo-editor'

export const EditorHomePage = () => {
    const router = useRouter()
    const { balance } = useCreditBalance()

    return (
        <div className="flex min-h-screen">
            <EditorSidebar balance={balance} />
            <main className="flex flex-1 items-center justify-center p-8">
                <div className="w-full max-w-xl space-y-8">
                    <div className="space-y-2 text-center">
                        <h1 className="text-3xl font-semibold text-balance">
                            Edit photos by simply asking.
                        </h1>
                        <p className="text-neutral-400">
                            Upload a photo, describe the change, and let AI edit it for you.
                        </p>
                    </div>
                    <UploadDropzone onUploaded={(id) => router.push(`/editor/${id}`)} />
                    <div className="text-center text-xs text-neutral-500">
                        Try: “Remove the person in the background” · “Make the sky more
                        dramatic” · “Make this look like golden hour”
                    </div>
                </div>
            </main>
        </div>
    )
}
