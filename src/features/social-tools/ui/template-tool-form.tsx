'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import {
    findCanvasPresetBySize,
    findSlotElement,
    getCanvasPreset,
    getImageReplacePatch,
    reapplyTemplate,
    type CanvasDocument,
    type CanvasDocumentActions,
    type CanvasImageContent,
    type CanvasImageElement,
} from '@/entities/canvas'
import { cn } from '@/shared/lib/css/utils'
import type { TemplateToolDefinition } from '../model/social-tools'
import { currentTemplate, planTextChange } from '../model/template-tool-actions'
import { PhotoControls, type ToolProjectImage } from './photo-controls'
import { TemplatePicker } from './template-picker'

const controlClass =
    'w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'

interface TemplateToolFormProps {
    tool: TemplateToolDefinition
    document: CanvasDocument
    actions: CanvasDocumentActions
    images: ToolProjectImage[]
    loadProjectImage: (versionId: string) => Promise<CanvasImageContent | null>
    resolveImageSrc: (element: CanvasImageElement) => string
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="flex flex-col gap-2">
            <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h2>
            {children}
        </section>
    )
}

/** The tool's whole UI: every control edits the canvas document (autosaved, undoable). */
export function TemplateToolForm({ tool, document, actions, images, loadProjectImage, resolveImageSrc }: TemplateToolFormProps) {
    const [replacing, setReplacing] = useState<string | null>(null)
    const template = currentTemplate(document, tool)
    const photo = findSlotElement(document, 'primary-image')
    const preset = findCanvasPresetBySize(document)
    const colorElement = tool.colorSlot ? findSlotElement(document, tool.colorSlot) : undefined

    const setText = (slot: TemplateToolDefinition['fields'][number]['slot'], text: string) => {
        const change = planTextChange(document, tool, slot, text)
        if (change.kind === 'patch') actions.updateElement(change.elementId, { text: change.text })
        else actions.applyDocument(change.document)
    }

    const replacePhoto = async (versionId: string) => {
        if (photo?.type !== 'image') return
        setReplacing(versionId)
        try {
            const image = await loadProjectImage(versionId)
            if (!image) toast.error('Could not load that photo')
            else actions.updateElement(photo.id, getImageReplacePatch(image))
        } finally {
            setReplacing(null)
        }
    }

    return (
        <div className="flex flex-col gap-6" data-testid="social-tool-form">
            <Section title="Template">
                <TemplatePicker
                    tool={tool}
                    document={document}
                    resolveImageSrc={resolveImageSrc}
                    onPick={(next) => actions.applyDocument(reapplyTemplate(document, next))}
                />
            </Section>

            {tool.presetIds.length > 1 ? (
                <Section title="Format">
                    <select
                        className={cn(controlClass, 'h-9 py-0')}
                        value={preset?.id ?? ''}
                        data-testid="social-tool-format"
                        onChange={(event) => {
                            const next = getCanvasPreset(event.target.value)
                            if (next) actions.applyDocument(reapplyTemplate(document, template, next))
                        }}
                    >
                        {preset ? null : <option value="">Custom · {document.width} × {document.height}</option>}
                        {tool.presetIds.map((id) => {
                            const option = getCanvasPreset(id)!
                            return (
                                <option key={id} value={id}>
                                    {option.name} · {option.width} × {option.height}
                                </option>
                            )
                        })}
                    </select>
                </Section>
            ) : null}

            <Section title="Text">
                {tool.fields.map((field) => {
                    const element = findSlotElement(document, field.slot)
                    const value = element?.type === 'text' ? element.text : ''
                    const common = {
                        value,
                        placeholder: field.placeholder,
                        'aria-label': field.label,
                        'data-testid': `social-tool-field-${field.slot}`,
                        className: controlClass,
                        onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                            setText(field.slot, event.target.value),
                    }
                    return (
                        <label key={field.slot} className="flex flex-col gap-1">
                            <span className="text-[11px] text-muted-foreground">{field.label}</span>
                            {field.multiline ? <textarea rows={2} {...common} /> : <input type="text" {...common} />}
                        </label>
                    )
                })}
                {colorElement?.type === 'text' ? (
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="color"
                            value={colorElement.fill}
                            aria-label="Title colour"
                            className="size-8 cursor-pointer rounded-md border border-input p-0.5"
                            onChange={(event) => actions.updateElement(colorElement.id, { fill: event.target.value })}
                        />
                        Title colour
                    </label>
                ) : null}
            </Section>

            {photo?.type === 'image' ? (
                <Section title="Photo">
                    <PhotoControls
                        element={photo}
                        images={images}
                        replacing={replacing}
                        onReplace={(versionId) => void replacePhoto(versionId)}
                        onChange={(patch) => actions.updateElement(photo.id, patch)}
                    />
                </Section>
            ) : null}
        </div>
    )
}
