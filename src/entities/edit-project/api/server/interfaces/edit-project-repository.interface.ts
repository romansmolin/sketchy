import type {
    CreateEditVersionInput,
    EditProject,
    EditProjectListItem,
    EditVersion,
    UpdateEditVersionInput,
} from '../../../model/types'

export interface IEditProjectRepository {
    createProject(userId: string, name: string): Promise<EditProject>
    findProjectById(id: string): Promise<EditProject | null>
    findProjectsByUserId(userId: string, limit?: number): Promise<EditProjectListItem[]>
    touchProject(id: string): Promise<void>
    deleteProject(id: string): Promise<void>

    createVersion(input: CreateEditVersionInput): Promise<EditVersion>
    findVersionById(id: string): Promise<EditVersion | null>
    findVersionsByProjectId(projectId: string): Promise<EditVersion[]>
    updateVersion(id: string, input: UpdateEditVersionInput): Promise<EditVersion>
}
