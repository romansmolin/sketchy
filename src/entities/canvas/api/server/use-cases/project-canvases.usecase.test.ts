import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import { AppError } from '@/shared/errors/app-error'
import type { CanvasDocument } from '../../../model/types'
import { InMemoryCanvasRepository } from '../testing/in-memory-canvas.repository'
import { CreateProjectCanvasUseCase } from './create-project-canvas.usecase'
import { DeleteProjectCanvasUseCase } from './delete-project-canvas.usecase'
import { GetProjectCanvasUseCase } from './get-project-canvas.usecase'
import { ListProjectCanvasesUseCase } from './list-project-canvases.usecase'
import { SaveProjectCanvasUseCase } from './save-project-canvas.usecase'

const USER_ID = 'user-1'
const PROJECT_ID = 'project-1'
const IMAGE_URL = 'https://bucket.s3.eu-central-1.amazonaws.com/projects/user-1/project-1/v1.png'

const doc = (width: number, height: number): CanvasDocument => ({
    version: 1,
    width,
    height,
    background: { type: 'solid', color: '#ffffff' },
    elements: [
        {
            id: 'img',
            type: 'image',
            x: 0,
            y: 0,
            width,
            height,
            rotation: 0,
            opacity: 1,
            src: IMAGE_URL,
            source: { kind: 'project-version', versionId: 'v1' },
            naturalWidth: 1000,
            naturalHeight: 1000,
        },
    ],
})

describe('project canvases', () => {
    let canvases: InMemoryCanvasRepository
    let projectRepo: IEditProjectRepository

    beforeEach(() => {
        canvases = new InMemoryCanvasRepository()
        projectRepo = {
            findProjectById: vi.fn(async (id: string) => (id === PROJECT_ID ? { id, userId: USER_ID } : null)),
            findVersionsByProjectId: vi.fn(async () => [{ id: 'v1', status: 'completed', imageUrl: IMAGE_URL }]),
        } as unknown as IEditProjectRepository
    })

    it('a project migrated from the single-canvas table keeps working through the legacy API', async () => {
        // A migrated row: the old document becomes the primary canvas (position 0).
        canvases.seed(PROJECT_ID, doc(1080, 1080))
        const legacy = await new GetProjectCanvasUseCase(canvases, projectRepo).execute(USER_ID, PROJECT_ID)
        expect(legacy.document).toEqual(doc(1080, 1080))

        await new SaveProjectCanvasUseCase(canvases, projectRepo).execute(USER_ID, PROJECT_ID, null, {
            document: doc(1200, 627),
        })
        expect(canvases.canvases).toHaveLength(1)
        expect(canvases.canvases[0].document).toEqual(doc(1200, 627))
    })

    it('the legacy save creates the primary canvas when the project has none', async () => {
        await new SaveProjectCanvasUseCase(canvases, projectRepo).execute(USER_ID, PROJECT_ID, null, {
            document: doc(1080, 1080),
        })
        expect(await canvases.findPrimary(PROJECT_ID)).toMatchObject({ name: 'Main', position: 0 })
    })

    it('lists canvases primary first with project images', async () => {
        await new CreateProjectCanvasUseCase(canvases, projectRepo).execute(USER_ID, PROJECT_ID, {
            name: 'Main',
            document: doc(1080, 1080),
        })
        await new CreateProjectCanvasUseCase(canvases, projectRepo).execute(USER_ID, PROJECT_ID, {
            name: 'Story',
            document: doc(1080, 1920),
        })
        const result = await new ListProjectCanvasesUseCase(canvases, projectRepo).execute(USER_ID, PROJECT_ID)
        expect(result.canvases.map((canvas) => [canvas.name, canvas.position])).toEqual([
            ['Main', 0],
            ['Story', 1],
        ])
        expect(result.baseImage).toEqual({ versionId: 'v1', url: IMAGE_URL })
    })

    it('saves the addressed canvas only', async () => {
        const first = canvases.seed(PROJECT_ID, doc(1080, 1080))
        const second = canvases.seed(PROJECT_ID, doc(1080, 1920), 'Story')
        await new SaveProjectCanvasUseCase(canvases, projectRepo).execute(USER_ID, PROJECT_ID, second.id, {
            document: doc(1080, 1350),
        })
        expect(first.document).toEqual(doc(1080, 1080))
        expect(second.document).toEqual(doc(1080, 1350))
    })

    it('does not save a canvas of another project', async () => {
        const foreign = canvases.seed('project-2', doc(1080, 1080))
        await expect(
            new SaveProjectCanvasUseCase(canvases, projectRepo).execute(USER_ID, PROJECT_ID, foreign.id, {
                document: doc(1080, 1350),
            })
        ).rejects.toMatchObject({ statusCode: 404 })
    })

    it('rejects documents with foreign images', async () => {
        const bad = doc(1080, 1080)
        ;(bad.elements[0] as { src: string }).src = 'https://evil.example.com/x.png'
        await expect(
            new CreateProjectCanvasUseCase(canvases, projectRepo).execute(USER_ID, PROJECT_ID, {
                name: 'Main',
                document: bad,
            })
        ).rejects.toBeInstanceOf(AppError)
        expect(canvases.canvases).toHaveLength(0)
    })

    it('deletes a canvas but never the last one', async () => {
        const first = canvases.seed(PROJECT_ID, doc(1080, 1080))
        const second = canvases.seed(PROJECT_ID, doc(1080, 1920), 'Story')
        const deleteUseCase = new DeleteProjectCanvasUseCase(canvases, projectRepo)

        await deleteUseCase.execute(USER_ID, PROJECT_ID, first.id)
        // The next canvas becomes primary.
        expect((await canvases.findPrimary(PROJECT_ID))?.id).toBe(second.id)

        await expect(deleteUseCase.execute(USER_ID, PROJECT_ID, second.id)).rejects.toMatchObject({ statusCode: 400 })
        expect(canvases.canvases).toHaveLength(1)
    })

    it('hides foreign projects as 404', async () => {
        await expect(new ListProjectCanvasesUseCase(canvases, projectRepo).execute('user-2', PROJECT_ID)).rejects.toMatchObject({
            statusCode: 404,
        })
    })
})
