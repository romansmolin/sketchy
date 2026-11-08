import { apiClient } from '@/shared/api/client/axios.config'

export type GenerationBatch = {
    id: string
    style: string
    count: number
    completed: number
    failed: number
    credits: number
    startedAt: string
    endedAt: string
}

export type AdminPurchase = {
    id: string
    status: string
    amountCents: number
    currency: string
    credits: number | null
    createdAt: string
}

export type UserActivity = {
    user: { id: string; email: string; name: string; createdAt: string; balance: number }
    batches: GenerationBatch[]
    purchases: AdminPurchase[]
}

export type GeneratedFile = { contentType: string; base64: string }

export type GeneratedReceipt = {
    receiptId: string
    file: GeneratedFile | null
}

export async function getUserActivity(email: string): Promise<UserActivity> {
    const response = await apiClient.post<UserActivity>('/api/admin/user-activity', { email })
    return response.data
}

export async function generateReceipt(
    paymentTokenId: string,
    format: 'api' | 'pdf' = 'api',
): Promise<GeneratedReceipt> {
    const response = await apiClient.post<GeneratedReceipt>('/api/admin/receipts', {
        paymentTokenId,
        format,
    })
    return response.data
}

export async function generateUserReport(email: string): Promise<GeneratedFile> {
    const response = await apiClient.post<{ file: GeneratedFile }>('/api/admin/user-report', { email })
    return response.data.file
}
