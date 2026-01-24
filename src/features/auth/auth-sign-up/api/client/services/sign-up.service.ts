import { apiClient } from '@/shared/api/client/axios.config'
import { SignUpDto } from '@/features/auth/auth-sign-up/contracts/sign-up.dto'

export interface SignUpResponse {
    user: {
        id: string
        email: string
        name: string
    }
    message: string
}

/**
 * Sign up service
 * Creates a new user account
 */
export async function signUp(data: SignUpDto): Promise<SignUpResponse> {
    const response = await apiClient.post<SignUpResponse>('/api/auth/sign-up', {
        email: data.email,
        password: data.password,
        name: data.name,
    })

    return response.data
}
