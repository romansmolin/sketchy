import { useState } from 'react'
import { ReactCompareSlider, ReactCompareSliderImage } from 'react-compare-slider'
import { Button } from '@/shared/ui/button'
import { Download, Trash2 } from 'lucide-react'
import type { Generation } from '../api/client/services/generation.service'
import { getGenerationStyle } from '@/shared/config/generation-styles'

type ImageTransformResultsProps = {
    previewUrl: string | null
    completedGeneration: Generation | null
    recentGenerations: Generation[]
    onDownload: () => void
    onDownloadGeneration: (id: string) => void
    onDeleteGeneration: (id: string) => void | Promise<void>
}

export function ImageTransformResults({
    previewUrl,
    completedGeneration,
    recentGenerations,
    onDownload,
    onDownloadGeneration,
    onDeleteGeneration,
}: ImageTransformResultsProps) {
    const [confirmId, setConfirmId] = useState<string | null>(null)
    return (
        <div className="space-y-6">
            {completedGeneration && previewUrl && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="text-lg font-semibold">Before / After</h3>
                        <div className="flex gap-2">
                            <Button onClick={onDownload} variant="outline">
                                <Download className="w-4 h-4 mr-2" />
                                Download
                            </Button>
                            <Button
                                onClick={() => onDeleteGeneration(completedGeneration.id)}
                                variant="outline"
                                className="text-rose-600 hover:text-rose-600"
                            >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Delete
                            </Button>
                        </div>
                    </div>
                    <div className="rounded-lg overflow-hidden border">
                        <ReactCompareSlider
                            itemOne={<ReactCompareSliderImage src={previewUrl} alt="Before" />}
                            itemTwo={
                                <ReactCompareSliderImage
                                    src={completedGeneration.outputImageUrl || ''}
                                    alt="After"
                                />
                            }
                            style={{ height: '400px' }}
                        />
                    </div>
                    <p className="text-center text-sm text-muted-foreground">Drag to compare</p>
                </div>
            )}

            <div>
                <h3 className="text-lg font-semibold mb-4">Recent Generations</h3>
                <div className="space-y-3">
                    {recentGenerations.length === 0 && (
                        <p className="text-center text-muted-foreground py-8">
                            No generations yet
                        </p>
                    )}
                    {recentGenerations.map((gen) => (
                        <div
                            key={gen.id}
                            className="flex items-center gap-4 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                            data-testid="recent-generation"
                        >
                            <div className="w-16 h-16 bg-muted rounded overflow-hidden flex-shrink-0">
                                {gen.outputImageUrl && (
                                    <img
                                        src={gen.outputImageUrl}
                                        alt={`${gen.style} generation`}
                                        className="w-full h-full object-cover"
                                    />
                                )}
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="text-sm font-medium">
                                        {getGenerationStyle(gen.style)?.label ?? gen.style}
                                    </span>
                                    <span
                                        className={`text-xs px-2 py-0.5 rounded-full ${
                                            gen.status === 'completed'
                                                ? 'bg-green-100 text-green-700'
                                                : gen.status === 'processing'
                                                ? 'bg-yellow-100 text-yellow-700'
                                                : 'bg-red-100 text-red-700'
                                        }`}
                                    >
                                        {gen.status}
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {new Date(gen.createdAt).toLocaleDateString()}
                                </p>
                            </div>

                            {confirmId === gen.id ? (
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setConfirmId(null)}
                                        className="text-xs font-medium text-muted-foreground hover:text-foreground"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            await onDeleteGeneration(gen.id)
                                            setConfirmId(null)
                                        }}
                                        className="text-xs font-semibold text-rose-600"
                                        data-testid="recent-delete-confirm"
                                    >
                                        Delete
                                    </button>
                                </div>
                            ) : (
                                <div className="flex items-center gap-1">
                                    {gen.status === 'completed' && gen.outputImageUrl && (
                                        <button
                                            type="button"
                                            onClick={() => onDownloadGeneration(gen.id)}
                                            className="rounded p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                                            aria-label="Download"
                                            data-testid="recent-download"
                                        >
                                            <Download className="h-4 w-4" />
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setConfirmId(gen.id)}
                                        className="rounded p-2 text-muted-foreground hover:bg-rose-50 hover:text-rose-600"
                                        aria-label="Delete"
                                        data-testid="recent-delete"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}
