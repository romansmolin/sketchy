'use client'

import { AlertTriangle } from 'lucide-react'
import { CANVAS_PRESETS, getCanvasTemplates } from '@/entities/canvas'
import { cn } from '@/shared/lib/css/utils'
import type { SocialFormatsState } from '../model/use-social-formats'
import type { ToolProjectImage } from './photo-controls'

const controlClass =
    'w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'

interface SocialFormatsSettingsProps {
    state: SocialFormatsState
    images: ToolProjectImage[]
    costPerFormat: number
}

export function SocialFormatsSettings({ state, images, costPerFormat }: SocialFormatsSettingsProps) {
    const disabled = state.phase.name === 'generating'
    return (
        <div className="flex flex-col gap-6" data-testid="social-formats">
            {state.error ? (
                <div
                    role="alert"
                    data-testid="social-formats-error"
                    className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                >
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>{state.error}</span>
                </div>
            ) : null}

            <fieldset className="flex flex-col gap-2" disabled={disabled}>
                <legend className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Photo</legend>
                <div className="grid grid-cols-5 gap-1.5">
                    {images.map((image) => (
                        <button
                            key={image.versionId}
                            type="button"
                            aria-pressed={image.versionId === state.source}
                            aria-label="Use this photo"
                            onClick={() => state.chooseSource(image.versionId)}
                            className={cn(
                                'aspect-square overflow-hidden rounded-md border bg-muted',
                                image.versionId === state.source ? 'border-primary ring-2 ring-primary/40' : 'border-border'
                            )}
                        >
                            <img src={image.previewUrl} alt="" className="size-full object-cover" />
                        </button>
                    ))}
                </div>
            </fieldset>

            <fieldset className="flex flex-col gap-1.5" disabled={disabled}>
                <legend className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Formats</legend>
                {CANVAS_PRESETS.map((preset) => (
                    <label key={preset.id} className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={state.presetIds.includes(preset.id)}
                            onChange={() => state.togglePreset(preset.id)}
                            data-testid={`social-formats-format-${preset.id}`}
                            className="size-4 accent-primary"
                        />
                        <span className="flex-1">{preset.name}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                            {preset.width} × {preset.height}
                        </span>
                    </label>
                ))}
                <p className="text-xs text-muted-foreground">⚡ {costPerFormat} per format</p>
            </fieldset>

            <fieldset className="flex flex-col gap-3" disabled={disabled}>
                <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Design</span>
                    <select
                        value={state.templateId}
                        onChange={(event) => state.chooseTemplate(event.target.value)}
                        className={cn(controlClass, 'h-9 py-0')}
                        data-testid="social-formats-template"
                    >
                        <option value="">Photo only</option>
                        {getCanvasTemplates().map((template) => (
                            <option key={template.id} value={template.id}>
                                Template · {template.name}
                            </option>
                        ))}
                    </select>
                </label>
                {state.templateId ? (
                    <label className="flex flex-col gap-1">
                        <span className="text-sm font-medium">Headline</span>
                        <input
                            type="text"
                            value={state.headline}
                            maxLength={200}
                            onChange={(event) => state.changeHeadline(event.target.value)}
                            placeholder="Your headline here"
                            className={controlClass}
                            data-testid="social-formats-headline"
                        />
                    </label>
                ) : null}
            </fieldset>
        </div>
    )
}
