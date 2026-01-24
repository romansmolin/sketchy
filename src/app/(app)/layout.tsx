import { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { getSession } from '@/shared/lib/auth/get-session'
import { UserMenu } from '@/entities/user/ui/user-menu'
import { LogoutButton } from '@/features/auth/auth-logout/ui/logout-button'

/**
 * Protected app layout
 * Requires authentication to access
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
    const session = await getSession()

    if (!session) {
        redirect('/auth')
    }

    return (
        <div className="min-h-screen">
            <header className="border-b">
                <div className="container mx-auto flex items-center justify-between p-4">
                    <h1 className="text-xl font-bold">My App</h1>
                    <div className="flex items-center gap-4">
                        <UserMenu />
                        <LogoutButton />
                    </div>
                </div>
            </header>
            <main className="container mx-auto p-4">{children}</main>
        </div>
    )
}
