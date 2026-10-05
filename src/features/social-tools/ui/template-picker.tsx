'use client'

import { useMemo } from 'react'
import {
    getCanvasTemplates,
    reapplyTemplate,
    type CanvasDocument,
    type CanvasImageElement,
    type CanvasTemplate,
} from '@/entities/canvas'
import { artboardAspect, RedesignDocumentPreview } from '@/features/canvas-editor'
import { cn } from '@/shared/lib/css/utils'
import type { TemplateToolDefinition } from '../model/social-tools'

interface TemplatePickerProps {
    tool: TemplateToolDefinition
    document: CanvasDocument
    resolveImageSrc: (element: CanvasImageElement) => string
    onPick: (template: CanvasTemplate) => void
}

/** The tool's templates, each previewed with the current photo and texts. */
export function TemplatePicker({ tool, document, resolveImageSrc, onPick }: TemplatePickerProps) {
    const cards = useMemo(
        () =>
            getCanvasTemplates()
                .filter((template) => template.category === tool.category)
                .map((template) => ({ template, preview: reapplyTemplate(document, template) })),
        [tool.category, document]
    )

    return (
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Template">
            {cards.map(({ template, preview }) => {
                const selected = template.id === document.templateId
                return (
                    <button
                        key={template.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        data-testid={`social-tool-template-${template.id}`}
                        onClick={() => !selected && onPick(template)}
                        className={cn(
                            'flex flex-col overflow-hidden rounded-lg border text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                            selected ? 'border-primary ring-2 ring-primary/30' : 'border-border hover:border-primary/60'
                        )}
                    >
                        <RedesignDocumentPreview
                            document={preview}
                            resolveImageSrc={resolveImageSrc}
                            padding={2}
                            className="w-full bg-muted"
                            style={artboardAspect(preview)}
                        />
                        <span className="truncate px-2 py-1.5 text-xs font-medium">{template.name}</span>
                    </button>
                )
            })}
        </div>
    )
}
