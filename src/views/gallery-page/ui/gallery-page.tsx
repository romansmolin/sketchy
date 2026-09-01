import type { GalleryItem } from '@/features/image-transform'
import { GalleryCard } from './gallery-card'

type GalleryPageProps = {
    items?: GalleryItem[]
    isLoading?: boolean
    totalCount?: number
    onDelete?: (id: string) => void | Promise<void>
}

const SKELETON_ITEMS = Array.from({ length: 9 }, (_, index) => index)

const formatDate = (value: string) => {
    const parsed = new Date(value)
    if (Number.isNaN(parsed.getTime())) return 'Unknown date'
    return parsed.toLocaleDateString()
}

export const GalleryPage = ({
    items = [],
    isLoading = false,
    totalCount,
    onDelete,
}: GalleryPageProps) => {
    const completedCount = totalCount ?? items.length
    const stylesUsed = new Set(items.map((item) => item.style)).size
    const lastCreated = items[0]?.createdAt ? formatDate(items[0].createdAt) : '—'

    return (
        <div className="min-h-screen bg-background">
            <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-12">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                    <div className="space-y-3">
                        <h1 className="text-3xl font-semibold text-slate-900 sm:text-4xl">
                            Your Gallery
                        </h1>
                        <p className="max-w-xl text-sm text-slate-600">
                            Completed generations only. Scroll to explore all outputs.
                        </p>
                    </div>

                    <div className="grid w-full gap-3 sm:grid-cols-3 lg:w-auto lg:min-w-[360px]">
                        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                                Completed
                            </p>
                            <p className="mt-2 text-2xl font-semibold text-slate-900">
                                {completedCount}
                            </p>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                                Styles used
                            </p>
                            <p className="mt-2 text-2xl font-semibold text-slate-900">
                                {stylesUsed}
                            </p>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                                Latest
                            </p>
                            <p className="mt-2 text-sm font-semibold text-slate-900">
                                {lastCreated}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="mt-10">
                    {isLoading && (
                        <div className="columns-1 gap-6 sm:columns-2 xl:columns-3">
                            {SKELETON_ITEMS.map((index) => (
                                <div
                                    key={index}
                                    className="mb-6 break-inside-avoid rounded-3xl border border-slate-200 bg-white p-3 shadow-sm"
                                >
                                    <div className="h-60 w-full animate-pulse rounded-2xl bg-gradient-to-br from-slate-200 via-slate-100 to-slate-200" />
                                    <div className="mt-4 space-y-2">
                                        <div className="h-4 w-2/3 animate-pulse rounded-full bg-slate-200" />
                                        <div className="h-3 w-1/3 animate-pulse rounded-full bg-slate-200" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {!isLoading && items.length === 0 && (
                        <div className="rounded-3xl border border-dashed border-slate-300/70 bg-white p-12 text-center shadow-sm">
                            <p className="text-lg font-semibold text-slate-800">
                                Your gallery is empty
                            </p>
                            <p className="mt-2 text-sm text-slate-600">
                                Start generating images to populate your gallery with bold AI styles.
                            </p>
                        </div>
                    )}

                    {!isLoading && items.length > 0 && (
                        <div className="columns-1 gap-6 sm:columns-2 xl:columns-3">
                            {items.map((item, index) => (
                                <GalleryCard
                                    key={item.id}
                                    item={item}
                                    index={index}
                                    onDelete={onDelete ?? (() => {})}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
