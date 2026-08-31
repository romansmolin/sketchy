import { z } from 'zod'
import { nameSchema, passwordSchema } from '@/shared/lib/validation/common-schemas'

/**
 * Update profile (name only in v1).
 */
export const updateNameSchema = z.object({
    name: nameSchema,
})

export type UpdateNameDto = z.infer<typeof updateNameSchema>

/**
 * Change password. New password follows the same rules as sign-up.
 */
export const changePasswordSchema = z
    .object({
        currentPassword: z.string().min(1, 'Enter your current password'),
        newPassword: passwordSchema,
        confirmPassword: z.string().min(1, 'Please confirm your new password'),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
        message: 'Passwords do not match',
        path: ['confirmPassword'],
    })
    .refine((data) => data.newPassword !== data.currentPassword, {
        message: 'New password must be different from the current one',
        path: ['newPassword'],
    })

export type ChangePasswordDto = z.infer<typeof changePasswordSchema>

/**
 * Delete account. Requires the current password for re-authentication.
 */
export const deleteAccountSchema = z.object({
    password: z.string().min(1, 'Enter your password to confirm'),
})

export type DeleteAccountDto = z.infer<typeof deleteAccountSchema>
