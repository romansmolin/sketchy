import { authClient } from '@/shared/lib/auth/auth-client'

/**
 * Account services — thin wrappers over the Better Auth client that throw on error
 * so RTK Query / react-hook-form can handle a rejected promise uniformly.
 */

export async function updateName(name: string): Promise<void> {
    const response = await authClient.updateUser({ name })

    if (response.error) {
        throw new Error(response.error.message || 'Failed to update profile')
    }
}

export async function changePassword(params: {
    currentPassword: string
    newPassword: string
}): Promise<void> {
    const response = await authClient.changePassword({
        currentPassword: params.currentPassword,
        newPassword: params.newPassword,
        revokeOtherSessions: true,
    })

    if (response.error) {
        throw new Error(response.error.message || 'Failed to change password')
    }
}

export async function deleteAccount(password: string): Promise<void> {
    const response = await authClient.deleteUser({ password })

    if (response.error) {
        throw new Error(response.error.message || 'Failed to delete account')
    }
}

export type LinkedAccount = {
    provider: string
}

/**
 * Returns the auth providers linked to the current user (e.g. `credential`, `google`).
 * Used to decide whether the password section applies.
 */
export async function listLinkedAccounts(): Promise<LinkedAccount[]> {
    const response = await authClient.listAccounts()

    if (response.error) {
        throw new Error(response.error.message || 'Failed to load linked accounts')
    }

    return (response.data ?? []).map((account) => {
        const record = account as { providerId?: string; provider?: string }
        return { provider: record.providerId ?? record.provider ?? 'unknown' }
    })
}
