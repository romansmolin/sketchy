'use client'

import { useRouter } from 'next/navigation'
import { useLogoutMutation } from '../api/client/endpoints'
import { Button, type buttonVariants } from '@/shared/ui/button'
import type { VariantProps } from 'class-variance-authority'

type LogoutButtonProps = {
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
    className?: string
}

export function LogoutButton({ variant = 'outline', size, className }: LogoutButtonProps = {}) {
    const router = useRouter()
    const [logout, { isLoading }] = useLogoutMutation()

    const handleLogout = async () => {
        try {
            await logout().unwrap()
            router.push('/auth')
        } catch (error) {
            console.error('Logout failed:', error)
        }
    }

    return (
        <Button
            variant={variant}
            size={size}
            className={className}
            onClick={handleLogout}
            disabled={isLoading}
            data-testid="logout-button"
        >
            {isLoading ? 'Logging out...' : 'Logout'}
        </Button>
    )
}
