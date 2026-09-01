import { injectable } from 'inversify'
import { prisma } from '@/shared/lib/database/prisma'
import { IEditProjectRepository } from '../interfaces/edit-project-repository.interface'
import type {
    CreateEditVersionInput,
    EditProject,
    EditProjectListItem,
    EditVersion,
    EditVersionStatus,
    UpdateEditVersionInput,
} from '../../../model/types'

type ProjectRow = {
    id: string
    userId: string
    name: string
    createdAt: Date
    updatedAt: Date
}

type VersionRow = {
    id: string
    projectId: string
    parentVersionId: string | null
    prompt: string | null
    status: string
    imageUrl: string | null
    errorMessage: string | null
    assistantNote: string | null
    costCredits: number
    createdAt: Date
}

@injectable()
export class PrismaEditProjectRepository implements IEditProjectRepository {
    async createProject(userId: string, name: string): Promise<EditProject> {
        const project = await prisma.edit_project.create({
            data: {
                id: crypto.randomUUID(),
                userId,
                name,
                createdAt: new Date(),
                updatedAt: new Date(),
            },
        })
        return this.mapProject(project)
    }

    async findProjectById(id: string): Promise<EditProject | null> {
        const project = await prisma.edit_project.findUnique({ where: { id } })
        return project ? this.mapProject(project) : null
    }

    async findProjectsByUserId(userId: string, limit = 20): Promise<EditProjectListItem[]> {
        const projects = await prisma.edit_project.findMany({
            where: { userId },
            orderBy: { updatedAt: 'desc' },
            take: limit,
            include: {
                versions: {
                    where: { status: 'completed' },
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                },
            },
        })

        return projects.map((project) => ({
            ...this.mapProject(project),
            thumbnailUrl: project.versions[0]?.imageUrl ?? null,
        }))
    }

    async touchProject(id: string): Promise<void> {
        await prisma.edit_project.update({
            where: { id },
            data: { updatedAt: new Date() },
        })
    }

    async deleteProject(id: string): Promise<void> {
        await prisma.edit_project.delete({ where: { id } })
    }

    async createVersion(input: CreateEditVersionInput): Promise<EditVersion> {
        const version = await prisma.edit_version.create({
            data: {
                id: crypto.randomUUID(),
                projectId: input.projectId,
                parentVersionId: input.parentVersionId ?? null,
                prompt: input.prompt ?? null,
                status: input.status,
                imageUrl: input.imageUrl ?? null,
                errorMessage: null,
                assistantNote: null,
                costCredits: input.costCredits ?? 0,
                createdAt: new Date(),
            },
        })
        return this.mapVersion(version)
    }

    async findVersionById(id: string): Promise<EditVersion | null> {
        const version = await prisma.edit_version.findUnique({ where: { id } })
        return version ? this.mapVersion(version) : null
    }

    async findVersionsByProjectId(projectId: string): Promise<EditVersion[]> {
        const versions = await prisma.edit_version.findMany({
            where: { projectId },
            orderBy: { createdAt: 'asc' },
        })
        return versions.map((v) => this.mapVersion(v))
    }

    async updateVersion(id: string, input: UpdateEditVersionInput): Promise<EditVersion> {
        const version = await prisma.edit_version.update({
            where: { id },
            data: input,
        })
        return this.mapVersion(version)
    }

    private mapProject(row: ProjectRow): EditProject {
        return {
            id: row.id,
            userId: row.userId,
            name: row.name,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
        }
    }

    private mapVersion(row: VersionRow): EditVersion {
        return {
            id: row.id,
            projectId: row.projectId,
            parentVersionId: row.parentVersionId,
            prompt: row.prompt,
            status: row.status as EditVersionStatus,
            imageUrl: row.imageUrl,
            errorMessage: row.errorMessage,
            assistantNote: row.assistantNote,
            costCredits: row.costCredits,
            createdAt: row.createdAt,
        }
    }
}
