import { useEffect, useState } from 'react'
import { authClient } from '@/shared/lib/auth/auth-client'
import { listLinkedAccounts } from '../api/client/services/account.service'

export type AccountProfile = {
    name: string
    email: string
    image: string | null
    createdAt: Date | null
}

const PROVIDER_LABELS: Record<string, string> = {
    credential: 'Email and password',
    google: 'Google',
}

export function useAccount() {
    const { data: session, isPending: isSessionPending } = authClient.useSession()

    const [providers, setProviders] = useState<string[] | null>(null)
    const [providersError, setProvidersError] = useState<string | null>(null)

    useEffect(() => {
        let active = true

        listLinkedAccounts()
            .then((accounts) => {
                if (active) setProviders(accounts.map((a) => a.provider))
            })
            .catch((error: unknown) => {
                if (active) {
                    setProvidersError(
                        error instanceof Error
                            ? error.message
                            : 'Failed to load sign-in methods',
                    )
                }
            })

        return () => {
            active = false
        }
    }, [])

    const user = session?.user

    const profile: AccountProfile | null = user
        ? {
              name: user.name ?? '',
              email: user.email ?? '',
              image: user.image ?? null,
              createdAt: user.createdAt ? new Date(user.createdAt) : null,
          }
        : null

    const hasPassword = providers?.includes('credential') ?? false

    const signInMethods = (providers ?? []).map(
        (provider) => PROVIDER_LABELS[provider] ?? provider,
    )

    return {
        profile,
        isLoading: isSessionPending || (providers === null && providersError === null),
        hasPassword,
        signInMethods,
        providersError,
    }
}
