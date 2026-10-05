'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { createProjectCanvas, listProjectCanvases, loadProjectImageContent } from '@/entities/canvas'
import { apiErrorMessage } from '@/shared/api/client/api-error-message'
import { buildToolStartDocument, ToolStartError } from './build-tool-start-document'
import { getSocialTool, isTemplateTool, toolHref, type SocialToolId } from './social-tools'

/**
 * Opens a tool on a project. Template tools first create their own canvas (default template with
 * the project's latest photo), so the tool never overwrites an existing design.
 */
export function useStartToolSession(toolId: SocialToolId) {
    const router = useRouter()
    const [pending, setPending] = useState(false)
    // A second click while starting must not create a second canvas.
    const runningRef = useRef(false)

    const start = async (projectId: string) => {
        const tool = getSocialTool(toolId)
        if (!tool || runningRef.current) return
        if (!isTemplateTool(tool)) {
            router.push(toolHref(toolId, projectId))
            return
        }
        runningRef.current = true
        setPending(true)
        try {
            const { baseImage } = await listProjectCanvases(projectId)
            if (!baseImage) throw new ToolStartError('This project has no image yet')
            let photo
            try {
                photo = await loadProjectImageContent(projectId, baseImage)
            } catch {
                throw new ToolStartError('Could not load the project image')
            }
            const canvas = await createProjectCanvas(projectId, {
                name: tool.title.replace(/ (generator|maker)$/, ''),
                document: buildToolStartDocument(tool, photo),
            })
            router.push(toolHref(toolId, projectId, canvas.id))
        } catch (error) {
            toast.error(error instanceof ToolStartError ? error.message : (apiErrorMessage(error) ?? 'Could not start'))
            runningRef.current = false
            setPending(false)
        }
    }

    return { start, pending }
}
