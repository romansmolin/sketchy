import { api } from '@/shared/api/client/api'
import { normalizeError } from '@/shared/api/client/error-normalizer'
import {
    changePassword,
    deleteAccount,
    updateName,
} from './services/account.service'

const toQueryError = (error: unknown) => {
    const normalized = normalizeError(error)
    return {
        error: {
            status: 'CUSTOM_ERROR' as const,
            data: normalized,
            error: normalized.message,
        },
    }
}

/**
 * Account mutations. All go through the Better Auth client; on success the
 * session (name) may change, so invalidate the auth/user tags.
 */
export const accountApi = api.injectEndpoints({
    endpoints: (builder) => ({
        updateName: builder.mutation<void, string>({
            queryFn: async (name) => {
                try {
                    await updateName(name)
                    return { data: undefined }
                } catch (error) {
                    return toQueryError(error)
                }
            },
            invalidatesTags: ['User'],
        }),
        changePassword: builder.mutation<
            void,
            { currentPassword: string; newPassword: string }
        >({
            queryFn: async (params) => {
                try {
                    await changePassword(params)
                    return { data: undefined }
                } catch (error) {
                    return toQueryError(error)
                }
            },
            invalidatesTags: ['Auth'],
        }),
        deleteAccount: builder.mutation<void, string>({
            queryFn: async (password) => {
                try {
                    await deleteAccount(password)
                    return { data: undefined }
                } catch (error) {
                    return toQueryError(error)
                }
            },
            invalidatesTags: ['Auth', 'User'],
        }),
    }),
})

export const {
    useUpdateNameMutation,
    useChangePasswordMutation,
    useDeleteAccountMutation,
} = accountApi
