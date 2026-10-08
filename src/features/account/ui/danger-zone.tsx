'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Alert } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { normalizeError } from '@/shared/api/client/error-normalizer'
import { DeleteAccountDto, deleteAccountSchema } from '../contracts/account.dto'
import { useDeleteAccountMutation } from '../api/client/endpoints'

type DangerZoneProps = {
    canDelete: boolean
}

export const DangerZone = ({ canDelete }: DangerZoneProps) => {
    const router = useRouter()
    const [deleteAccount, { isLoading }] = useDeleteAccountMutation()
    const [isConfirmOpen, setIsConfirmOpen] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<DeleteAccountDto>({
        resolver: zodResolver(deleteAccountSchema),
    })

    const closeConfirm = () => {
        setIsConfirmOpen(false)
        setError(null)
        reset()
    }

    const onSubmit = async (data: DeleteAccountDto) => {
        setError(null)
        try {
            await deleteAccount(data.password).unwrap()
            toast.success('Your account has been deleted.')
            router.push('/')
        } catch (err) {
            setError(normalizeError(err).message)
        }
    }

    return (
        <div className="space-y-3" data-testid="danger-zone">
            <p className="text-sm text-muted-foreground">
                Deleting your account permanently removes your profile, credits, and
                generations. This cannot be undone.
            </p>

            {canDelete ? (
                <Button
                    type="button"
                    variant="destructive"
                    onClick={() => setIsConfirmOpen(true)}
                    data-testid="delete-account-open"
                >
                    Delete account
                </Button>
            ) : (
                <Alert data-testid="delete-account-unavailable">
                    Accounts that sign in with Google can&apos;t be deleted here yet. Email{' '}
                    <a href="mailto:info@usesketch.net">info@usesketch.net</a> to remove your
                    account.
                </Alert>
            )}

            {isConfirmOpen && (
                <div
                    className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4"
                    data-testid="delete-account-modal"
                >
                    <div className="w-full max-w-md rounded-2xl bg-background p-6 shadow-xl">
                        <div className="space-y-1">
                            <p className="text-base font-semibold">Delete account</p>
                            <p className="text-sm text-muted-foreground">
                                Enter your password to confirm. This is permanent.
                            </p>
                        </div>

                        <form
                            onSubmit={handleSubmit(onSubmit)}
                            className="mt-4 space-y-4"
                            data-testid="delete-account-form"
                        >
                            {error && (
                                <Alert variant="destructive" data-testid="delete-account-error">
                                    {error}
                                </Alert>
                            )}

                            <div className="space-y-2">
                                <Label htmlFor="delete-password">Password</Label>
                                <Input
                                    id="delete-password"
                                    type="password"
                                    autoComplete="current-password"
                                    {...register('password')}
                                    data-testid="delete-account-password"
                                />
                                {errors.password && (
                                    <p className="text-sm text-destructive">
                                        {errors.password.message}
                                    </p>
                                )}
                            </div>

                            <div className="flex justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={closeConfirm}
                                    data-testid="delete-account-cancel"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    variant="destructive"
                                    disabled={isLoading}
                                    data-testid="delete-account-confirm"
                                >
                                    {isLoading ? 'Deleting...' : 'Delete account'}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}
