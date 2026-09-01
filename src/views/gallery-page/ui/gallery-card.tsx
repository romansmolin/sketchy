'use client'

import { useState } from 'react'
import { Download, Trash2 } from 'lucide-react'
import { downloadHref, type GalleryItem } from '@/features/image-transform'
import { getGenerationStyle } from '@/shared/config/generation-styles'

type GalleryCardProps = {
    item: GalleryItem
    index: number
    onDelete: (id: string) => void | Promise<void>
}

const formatDate = (value: string) => {
    const parsed = new Date(value)
    if (Number.isNaN(parsed.getTime())) return 'Unknown date'
    return parsed.toLocaleDateString()
}

const aspectFor = (index: number) => {
    const mod = index % 3
    if (mod === 0) return 'aspect-[4/5]'
    if (mod === 1) return 'aspect-[3/4]'
    return 'aspect-[4/3]'
}

export const GalleryCard = ({ item, index, onDelete }: GalleryCardProps) => {
    const [confirming, setConfirming] = useState(false)
    const [isDeleting, setIsDeleting] = useState(false)
    const styleLabel = getGenerationStyle(item.style)?.label ?? item.style

    const handleDelete = async () => {
        setIsDeleting(true)
        try {
            await onDelete(item.id)
        } finally {
            setIsDeleting(false)
            setConfirming(false)
        }
    }

    return (
        <div
            className="mb-6 break-inside-avoid rounded-3xl border border-slate-200 bg-white p-3 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
            data-testid="gallery-card"
        >
            <div className="group relative overflow-hidden rounded-2xl">
                <img
                    src={item.imageUrl}
                    alt={item.title ?? `${styleLabel} generation`}
                    className={`h-auto w-full object-cover transition duration-500 group-hover:scale-[1.02] ${aspectFor(index)}`}
                />

                <div className="absolute left-4 top-4 z-20 rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-sm">
                    {styleLabel}
                </div>
                {item.credits !== undefined && (
                    <div className="absolute right-4 top-4 z-20 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white shadow-sm">
                        {item.credits} credits
                    </div>
                )}

                <div className="absolute bottom-3 right-3 z-20 flex gap-2 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                    <a
                        href={downloadHref(item.id)}
                        download
                        className="rounded-full bg-white p-2 text-slate-700 shadow-sm transition hover:bg-slate-100"
                        aria-label="Download image"
                        data-testid="gallery-download"
                    >
                        <Download className="h-4 w-4" />
                    </a>
                    <button
                        type="button"
                        onClick={() => setConfirming(true)}
                        className="rounded-full bg-white p-2 text-rose-600 shadow-sm transition hover:bg-rose-50"
                        aria-label="Delete image"
                        data-testid="gallery-delete"
                    >
                        <Trash2 className="h-4 w-4" />
                    </button>
                </div>

                {confirming && (
                    <div
                        className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-900/70 p-4 text-center"
                        data-testid="gallery-delete-confirm"
                    >
                        <p className="text-sm font-semibold text-white">Delete this image?</p>
                        <p className="text-xs text-slate-200">This cannot be undone.</p>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => setConfirming(false)}
                                disabled={isDeleting}
                                className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-slate-800"
                                data-testid="gallery-delete-cancel"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleDelete}
                                disabled={isDeleting}
                                className="rounded-full bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                                data-testid="gallery-delete-confirm-button"
                            >
                                {isDeleting ? 'Deleting...' : 'Delete'}
                            </button>
                        </div>
                    </div>
                )}
            </div>

            <div className="mt-4 space-y-2 px-1">
                <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-slate-900">
                        {item.title ?? 'Untitled generation'}
                    </p>
                    <span className="text-xs text-slate-500">{formatDate(item.createdAt)}</span>
                </div>
                <p className="text-xs text-slate-500">Hover to download or delete.</p>
            </div>
        </div>
    )
}
