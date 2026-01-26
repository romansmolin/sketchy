'use client'

import { useState, useCallback, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import {
    ReactCompareSlider,
    ReactCompareSliderImage,
} from 'react-compare-slider'
import { Button } from '@/shared/ui/button'
import { Upload, Sparkles, Download, Image as ImageIcon, Loader2 } from 'lucide-react'
import { createGeneration, getGenerations, type Generation } from '@/features/image-transform/api/client/services/generation.service'
import { getCreditBalance } from '@/features/credit-balance/api/client/services/credit.service'
import { toast } from 'sonner'

type TransformStyle = 'comics' | 'drawing'

export default function DashboardPage() {
    const [file, setFile] = useState<File | null>(null)
    const [previewUrl, setPreviewUrl] = useState<string | null>(null)
    const [selectedStyle, setSelectedStyle] = useState<TransformStyle | null>(null)
    const [isProcessing, setIsProcessing] = useState(false)
    const [completedGeneration, setCompletedGeneration] = useState<Generation | null>(null)
    const [recentGenerations, setRecentGenerations] = useState<Generation[]>([])
    const [creditBalance, setCreditBalance] = useState<number>(0)

    // Load credit balance and recent generations on mount
    useEffect(() => {
        loadCreditBalance()
        loadRecentGenerations()
    }, [])

    const loadCreditBalance = async () => {
        try {
            const { balance } = await getCreditBalance()
            setCreditBalance(balance)
        } catch (error) {
            console.error('Failed to load credit balance:', error)
        }
    }

    const loadRecentGenerations = async () => {
        try {
            const { generations } = await getGenerations(10)
            setRecentGenerations(generations)
        } catch (error) {
            console.error('Failed to load generations:', error)
        }
    }

    const onDrop = useCallback((acceptedFiles: File[]) => {
        const uploadedFile = acceptedFiles[0]
        if (!uploadedFile) return

        // Validate file size (5MB max)
        if (uploadedFile.size > 5 * 1024 * 1024) {
            toast.error('File too large (max 5MB)')
            return
        }

        setFile(uploadedFile)
        setPreviewUrl(URL.createObjectURL(uploadedFile))
        setCompletedGeneration(null) // Reset previous generation
    }, [])

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'image/png': ['.png'],
            'image/jpeg': ['.jpg', '.jpeg'],
            'image/webp': ['.webp'],
        },
        multiple: false,
        maxSize: 5 * 1024 * 1024,
    })

    const handleTransform = async () => {
        if (!file || !selectedStyle) return

        setIsProcessing(true)
        try {
            const response = await createGeneration(file, selectedStyle)
            toast.success('Image transformed successfully!')

            // Reload recent generations and get the completed one
            const { generations } = await getGenerations(10)
            setRecentGenerations(generations)

            const completed = generations.find((g) => g.id === response.id)
            if (completed) {
                setCompletedGeneration(completed)
            }

            // Refresh credit balance
            await loadCreditBalance()
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Transform failed')
        } finally {
            setIsProcessing(false)
        }
    }

    const handleDownload = () => {
        if (!completedGeneration?.outputImageUrl) return

        const link = document.createElement('a')
        link.href = completedGeneration.outputImageUrl
        link.download = `${selectedStyle}-output.png`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
    }

    return (
        <div className="min-h-screen bg-background">
            <div className="container mx-auto px-4 py-8">
                <h1 className="text-4xl font-bold mb-2">Image Transform</h1>
                <p className="text-muted-foreground mb-8">
                    Transform your images with AI-powered styles
                </p>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Left Panel - Upload & Controls */}
                    <div className="space-y-6">
                        {/* Upload Dropzone */}
                        <div
                            {...getRootProps()}
                            className={`
                                border-2 border-dashed rounded-lg p-12 text-center cursor-pointer
                                transition-colors
                                ${isDragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/25'}
                                ${file ? 'bg-muted/50' : 'hover:bg-muted/50'}
                            `}
                        >
                            <input {...getInputProps()} />
                            {file ? (
                                <div className="space-y-4">
                                    <div className="relative w-full aspect-video overflow-hidden rounded-lg">
                                        {previewUrl && (
                                            <img
                                                src={previewUrl}
                                                alt="Preview"
                                                className="w-full h-full object-contain"
                                            />
                                        )}
                                    </div>
                                    <p className="text-sm font-medium">{file.name}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {(file.size / 1024 / 1024).toFixed(2)} MB
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <Upload className="w-16 h-16 mx-auto text-muted-foreground" />
                                    <div>
                                        <p className="text-lg font-medium">
                                            {isDragActive ? 'Drop here...' : 'Click or drag image'}
                                        </p>
                                        <p className="text-sm text-muted-foreground mt-2">
                                            PNG, JPEG, WebP (max 5MB)
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Style Picker */}
                        <div>
                            <h3 className="text-lg font-semibold mb-4">Choose Style</h3>
                            <div className="grid grid-cols-2 gap-4">
                                <button
                                    onClick={() => setSelectedStyle('comics')}
                                    className={`
                                        p-6 rounded-lg border-2 transition-all
                                        ${selectedStyle === 'comics'
                                            ? 'border-primary bg-primary/10'
                                            : 'border-muted-foreground/25 hover:border-primary/50'
                                        }
                                    `}
                                >
                                    <Sparkles className="w-8 h-8 mb-2 mx-auto" />
                                    <h4 className="font-semibold">Comics</h4>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Bold colors & outlines
                                    </p>
                                </button>

                                <button
                                    onClick={() => setSelectedStyle('drawing')}
                                    className={`
                                        p-6 rounded-lg border-2 transition-all
                                        ${selectedStyle === 'drawing'
                                            ? 'border-primary bg-primary/10'
                                            : 'border-muted-foreground/25 hover:border-primary/50'
                                        }
                                    `}
                                >
                                    <ImageIcon className="w-8 h-8 mb-2 mx-auto" />
                                    <h4 className="font-semibold">Drawing</h4>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Pencil sketch effect
                                    </p>
                                </button>
                            </div>
                        </div>

                        {/* Credits Display */}
                        <div className="bg-muted rounded-lg p-4 flex items-center justify-between">
                            <div>
                                <p className="text-sm text-muted-foreground">Credits Balance</p>
                                <p className="text-2xl font-bold">{creditBalance}</p>
                            </div>
                            <Sparkles className="w-8 h-8 text-muted-foreground" />
                        </div>

                        {/* Transform Button */}
                        <Button
                            onClick={handleTransform}
                            disabled={!file || !selectedStyle || isProcessing}
                            className="w-full h-12 text-lg"
                            size="lg"
                        >
                            {isProcessing ? (
                                <>
                                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                                    Transforming...
                                </>
                            ) : (
                                <>
                                    <Sparkles className="w-5 h-5 mr-2" />
                                    Transform Image
                                </>
                            )}
                        </Button>
                    </div>

                    {/* Right Panel - Preview & Recent */}
                    <div className="space-y-6">
                        {/* Preview Compare */}
                        {completedGeneration && previewUrl && (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-lg font-semibold">Before / After</h3>
                                    <Button onClick={handleDownload} variant="outline">
                                        <Download className="w-4 h-4 mr-2" />
                                        Download
                                    </Button>
                                </div>
                                <div className="rounded-lg overflow-hidden border">
                                    <ReactCompareSlider
                                        itemOne={
                                            <ReactCompareSliderImage src={previewUrl} alt="Before" />
                                        }
                                        itemTwo={
                                            <ReactCompareSliderImage
                                                src={completedGeneration.outputImageUrl || ''}
                                                alt="After"
                                            />
                                        }
                                        style={{ height: '400px' }}
                                    />
                                </div>
                                <p className="text-center text-sm text-muted-foreground">
                                    Drag to compare
                                </p>
                            </div>
                        )}

                        {/* Recent Generations */}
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
                                                <span className="text-sm font-medium capitalize">
                                                    {gen.style}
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
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
