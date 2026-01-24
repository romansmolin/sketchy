import { apiClient } from '@/shared/api/client/axios.config'
import { SignInDto } from '@/features/auth/auth-sign-in/contracts/sign-in.dto'

export interface SignInResponse {
    user: {
        id: string
        email: string
        name: string
    }
    session: {
        token: string
        expiresAt: string
    }
}

/**
 * Sign in service
 * Authenticates a user with email and password
 */
export async function signIn(data: SignInDto): Promise<SignInResponse> {
    const response = await apiClient.post<SignInResponse>('/api/auth/sign-in', {
        email: data.email,
        password: data.password,
    })

    return response.data
}
