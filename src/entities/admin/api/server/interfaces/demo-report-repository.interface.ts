export type DemoReportJob = {
    id: string
    status: 'processing' | 'completed' | 'failed'
    fileBase64: string | null
    errorMessage: string | null
}

export interface IDemoReportRepository {
    create(userId: string): Promise<{ id: string }>
    markCompleted(id: string, fileBase64: string): Promise<void>
    markFailed(id: string, errorMessage: string): Promise<void>
    findForUser(id: string, userId: string): Promise<DemoReportJob | null>
}
