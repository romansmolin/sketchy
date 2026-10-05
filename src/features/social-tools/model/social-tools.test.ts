import { describe, expect, it } from 'vitest'
import { getCanvasPreset, getCanvasTemplate, getCanvasTemplates } from '@/entities/canvas'
import { CANVAS_HD_EXPORT_COST_CREDITS, CANVAS_SERIES_COST_PER_FORMAT_CREDITS } from '@/shared/config/canvas-pricing.config'
import { getSocialTool, isTemplateTool, SOCIAL_TOOLS, toolHref } from './social-tools'

describe('social tools', () => {
    it('are the four sidebar tools', () => {
        expect(SOCIAL_TOOLS.map((tool) => tool.id)).toEqual(['meme', 'thumbnail', 'banner', 'formats'])
        expect(getSocialTool('nope')).toBeUndefined()
    })

    it('reference existing templates, presets and slots', () => {
        for (const tool of SOCIAL_TOOLS.filter(isTemplateTool)) {
            const template = getCanvasTemplate(tool.defaultTemplateId)
            expect(template?.category, tool.id).toBe(tool.category)
            expect(tool.presetIds.length, tool.id).toBeGreaterThan(0)
            for (const id of tool.presetIds) expect(getCanvasPreset(id), `${tool.id}:${id}`).toBeDefined()

            const slots = new Set(
                getCanvasTemplates()
                    .filter((candidate) => candidate.category === tool.category)
                    .flatMap((candidate) => Object.values(candidate.layouts))
                    .flatMap((layout) => layout?.layers ?? [])
                    .flatMap((layer) => (layer.kind === 'text' && layer.binding ? [layer.binding.role] : []))
            )
            for (const field of tool.fields) expect(slots.has(field.slot), `${tool.id}:${field.slot}`).toBe(true)
        }
    })

    it('builds tool URLs', () => {
        expect(toolHref('meme')).toBe('/tools/meme')
        expect(toolHref('banner', 'p1', 'c1')).toBe('/tools/banner/p1?canvas=c1')
    })
    it('states its pricing from the config constants', () => {
        for (const tool of SOCIAL_TOOLS) {
            expect(tool.pricing, tool.id).toContain(
                String(isTemplateTool(tool) ? CANVAS_HD_EXPORT_COST_CREDITS : CANVAS_SERIES_COST_PER_FORMAT_CREDITS)
            )
        }
    })
})
