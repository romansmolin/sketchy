import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/shared/api/client/api-error-message'
import {
    deleteProject,
    getProjects,
    type ProjectListItemDto,
} from '../api/client/services/project.service'

export function useProjects() {
    const [projects, setProjects] = useState<ProjectListItemDto[]>([])
    const [isLoading, setIsLoading] = useState(true)

    const refresh = useCallback(async () => {
        try {
            const { projects: next } = await getProjects()
            setProjects(next)
        } catch (error) {
            console.error('Failed to load projects:', error)
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        void refresh()
    }, [refresh])

    const remove = useCallback(async (id: string) => {
        let snapshot: ProjectListItemDto[] = []
        setProjects((current) => {
            snapshot = current
            return current.filter((p) => p.id !== id)
        })
        try {
            await deleteProject(id)
            toast.success('Session deleted')
        } catch (error) {
            setProjects(snapshot)
            toast.error(apiErrorMessage(error) ?? 'Failed to delete session')
        }
    }, [])

    return { projects, isLoading, refresh, remove }
}
