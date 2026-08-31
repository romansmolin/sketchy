'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Alert } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { normalizeError } from '@/shared/api/client/error-normalizer'
import { ChangePasswordDto, changePasswordSchema } from '../contracts/account.dto'
import { useChangePasswordMutation } from '../api/client/endpoints'

export const PasswordSection = () => {
    const [changePassword, { isLoading }] = useChangePasswordMutation()
    const [error, setError] = useState<string | null>(null)

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<ChangePasswordDto>({
        resolver: zodResolver(changePasswordSchema),
    })

    const onSubmit = async (data: ChangePasswordDto) => {
        setError(null)
        try {
            await changePassword({
                currentPassword: data.currentPassword,
                newPassword: data.newPassword,
            }).unwrap()
            toast.success('Password changed. Other sessions were signed out.')
            reset()
        } catch (err) {
            setError(normalizeError(err).message)
        }
    }

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" data-testid="password-form">
            {error && (
                <Alert variant="destructive" data-testid="password-error">
                    {error}
                </Alert>
            )}

            <div className="space-y-2">
                <Label htmlFor="current-password">Current password</Label>
                <Input
                    id="current-password"
                    type="password"
                    autoComplete="current-password"
                    {...register('currentPassword')}
                    data-testid="current-password-input"
                />
                {errors.currentPassword && (
                    <p className="text-sm text-destructive">
                        {errors.currentPassword.message}
                    </p>
                )}
            </div>

            <div className="space-y-2">
                <Label htmlFor="new-password">New password</Label>
                <Input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    {...register('newPassword')}
                    data-testid="new-password-input"
                />
                {errors.newPassword && (
                    <p className="text-sm text-destructive">{errors.newPassword.message}</p>
                )}
            </div>

            <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirm new password</Label>
                <Input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    {...register('confirmPassword')}
                    data-testid="confirm-password-input"
                />
                {errors.confirmPassword && (
                    <p className="text-sm text-destructive">
                        {errors.confirmPassword.message}
                    </p>
                )}
            </div>

            <Button type="submit" disabled={isLoading} data-testid="change-password-submit">
                {isLoading ? 'Changing...' : 'Change password'}
            </Button>
        </form>
    )
}
