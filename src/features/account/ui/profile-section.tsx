'use client'

import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Alert } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { normalizeError } from '@/shared/api/client/error-normalizer'
import { UpdateNameDto, updateNameSchema } from '../contracts/account.dto'
import { useUpdateNameMutation } from '../api/client/endpoints'
import type { AccountProfile } from '../model/use-account'

type ProfileSectionProps = {
    profile: AccountProfile
    signInMethods: string[]
}

const formatDate = (value: Date | null) => {
    if (!value || Number.isNaN(value.getTime())) return '—'
    return value.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    })
}

export const ProfileSection = ({ profile, signInMethods }: ProfileSectionProps) => {
    const [updateName, { isLoading }] = useUpdateNameMutation()
    const [error, setError] = useState<string | null>(null)

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isDirty },
    } = useForm<UpdateNameDto>({
        resolver: zodResolver(updateNameSchema),
        values: { name: profile.name },
    })

    useEffect(() => {
        reset({ name: profile.name })
    }, [profile.name, reset])

    const onSubmit = async (data: UpdateNameDto) => {
        setError(null)
        try {
            await updateName(data.name).unwrap()
            toast.success('Profile updated')
            reset({ name: data.name })
        } catch (err) {
            setError(normalizeError(err).message)
        }
    }

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" data-testid="profile-form">
            {error && (
                <Alert variant="destructive" data-testid="profile-error">
                    {error}
                </Alert>
            )}

            <div className="space-y-2">
                <Label htmlFor="account-name">Name</Label>
                <Input
                    id="account-name"
                    type="text"
                    autoComplete="name"
                    {...register('name')}
                    data-testid="account-name-input"
                />
                {errors.name && (
                    <p className="text-sm text-destructive" data-testid="account-name-error">
                        {errors.name.message}
                    </p>
                )}
            </div>

            <div className="space-y-2">
                <Label htmlFor="account-email">Email</Label>
                <Input
                    id="account-email"
                    type="email"
                    value={profile.email}
                    readOnly
                    disabled
                    data-testid="account-email"
                />
                <p className="text-xs text-muted-foreground">
                    Email changes are not available yet.
                </p>
            </div>

            <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                    <dt className="text-muted-foreground">Member since</dt>
                    <dd className="font-medium">{formatDate(profile.createdAt)}</dd>
                </div>
                <div>
                    <dt className="text-muted-foreground">Sign-in method</dt>
                    <dd className="font-medium">
                        {signInMethods.length > 0 ? signInMethods.join(', ') : '—'}
                    </dd>
                </div>
            </dl>

            <Button
                type="submit"
                disabled={!isDirty || isLoading}
                data-testid="account-name-save"
            >
                {isLoading ? 'Saving...' : 'Save changes'}
            </Button>
        </form>
    )
}
