'use client'

import { GenericCard } from '@/shared/components'
import { Skeleton } from '@/shared/ui/skeleton'
import { Alert } from '@/shared/ui/alert'
import {
    DangerZone,
    PasswordSection,
    ProfileSection,
    useAccount,
} from '@/features/account'

export const AccountPage = () => {
    const { profile, isLoading, hasPassword, signInMethods, providersError } = useAccount()

    return (
        <div className="min-h-screen bg-background">
            <div className="mx-auto w-full max-w-3xl space-y-8 px-4 pb-16 pt-10">
                <header className="space-y-2">
                    <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
                        Account
                    </p>
                    <h1 className="text-3xl font-semibold">Your account</h1>
                    <p className="text-sm text-muted-foreground">
                        Manage your profile, password, and account.
                    </p>
                </header>

                {isLoading || !profile ? (
                    <div className="space-y-4">
                        <Skeleton className="h-48 w-full rounded-xl" />
                        <Skeleton className="h-48 w-full rounded-xl" />
                    </div>
                ) : (
                    <div className="space-y-6">
                        {providersError && (
                            <Alert variant="destructive">{providersError}</Alert>
                        )}

                        <GenericCard
                            cardTitle="Profile"
                            cardDescripiton="Your name and account details."
                            cardContent={
                                <ProfileSection
                                    profile={profile}
                                    signInMethods={signInMethods}
                                />
                            }
                        />

                        {hasPassword && (
                            <GenericCard
                                cardTitle="Password"
                                cardDescripiton="Change the password you use to sign in."
                                cardContent={<PasswordSection />}
                            />
                        )}

                        <GenericCard
                            cardTitle="Delete account"
                            cardDescripiton="Permanently remove your account and data."
                            cardContent={<DangerZone canDelete={hasPassword} />}
                        />
                    </div>
                )}
            </div>
        </div>
    )
}
