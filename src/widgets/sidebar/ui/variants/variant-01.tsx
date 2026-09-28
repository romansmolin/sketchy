'use client'

import * as React from 'react'
import {
    BookOpen,
    Bot,
    Frame,
    GalleryHorizontal,
    Image,
    Layers,
    LifeBuoy,
    Map,
    PieChart,
    Scale,
    Send,
    Settings2,
    SquareTerminal,
    UserCog,
    Wallet,
    Wand2,
} from 'lucide-react'
import {
    SidebarHeader,
    SidebarMenu,
    SidebarMenuItem,
    SidebarMenuButton,
    SidebarContent,
    SidebarFooter,
    Sidebar,
} from '@/shared/ui/sidebar'
import { NavMain } from '../sidebar-nav-menu/sidebar-nav-menu'
import { Logo } from '@/shared/components/logo/logo'
// Deep import, not the barrel: `@/entities/user`'s index.ts also re-exports
// server-only Prisma code, which breaks the client bundle for this component.
import { UserMenu } from '@/entities/user/ui/user-menu'
import { LogoutButton } from '@/features/auth'

const data = {
    user: {
        name: 'shadcn',
        email: 'm@example.com',
        avatar: '/avatars/shadcn.jpg',
    },
    navMain: [
        {
            title: 'Photo editor',
            url: '/editor',
            icon: Wand2,
        },
        {
            title: 'Transform Images',
            url: '/generate-image',
            icon: Image,
            // isActive: true,
            // items: [
            //     {
            //         title: 'History',
            //         url: '#',
            //     },
            //     {
            //         title: 'Starred',
            //         url: '#',
            //     },
            //     {
            //         title: 'Settings',
            //         url: '#',
            //     },
            // ],
        },
        {
            title: 'Collage',
            url: '/collage',
            icon: Layers,
        },
        {
            title: 'Gallery',
            url: '/gallery',
            icon: GalleryHorizontal,
        },
        {
            title: 'Wallet',
            url: '/wallet',
            icon: Wallet,
        },
        {
            title: 'Account',
            url: '/account',
            icon: UserCog,
        },
        {
            title: 'Legal',
            url: '/terms-of-service',
            icon: Scale,
            items: [
                { title: 'Terms of Service', url: '/terms-of-service' },
                { title: 'Privacy Policy', url: '/privacy-policy' },
                { title: 'Cookie Policy', url: '/cookie-policy' },
                { title: 'Return Policy', url: '/return-policy' },
            ],
        },
    ],
    navSecondary: [
        {
            title: 'Support',
            url: '#',
            icon: LifeBuoy,
        },
        {
            title: 'Feedback',
            url: '#',
            icon: Send,
        },
    ],
    projects: [
        {
            name: 'Design Engineering',
            url: '#',
            icon: Frame,
        },
        {
            name: 'Sales & Marketing',
            url: '#',
            icon: PieChart,
        },
        {
            name: 'Travel',
            url: '#',
            icon: Map,
        },
    ],
}

export function SidebarVariant01({ ...props }: React.ComponentProps<typeof Sidebar>) {
    return (
        <Sidebar variant="inset" {...props}>
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton className="rounded-[unset]" size="lg" asChild>
                            <div className="flex items-center gap-2 p-0!">
                                <div>
                                    <Logo aria-hidden="true" className="size-1" />
                                </div>
                                <h2 className="font-bold text-2xl">UseSketch</h2>
                            </div>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={data.navMain} />
            </SidebarContent>

            <SidebarFooter>
                <div className="flex items-center justify-between gap-2 px-2 py-2">
                    <UserMenu />
                    <LogoutButton size="sm" />
                </div>
            </SidebarFooter>
        </Sidebar>
    )
}
