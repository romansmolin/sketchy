'use client'

import * as React from 'react'
import {
    GalleryHorizontal,
    GalleryHorizontalEnd,
    Image,
    Laugh,
    Layers,
    LayoutTemplate,
    MonitorPlay,
    RectangleHorizontal,
    Scale,
    Sparkles,
    UserCog,
    Wallet,
} from 'lucide-react'
import {
    SidebarHeader,
    SidebarMenu,
    SidebarMenuItem,
    SidebarMenuButton,
    SidebarContent,
    SidebarFooter,
    SidebarRail,
    SidebarTrigger,
    Sidebar,
} from '@/shared/ui/sidebar'
import { NavGroup, type NavGroupConfig } from '../sidebar-nav-menu/sidebar-nav-menu'
import { Logo } from '@/shared/components/logo/logo'
// Deep import, not the barrel: `@/entities/user`'s index.ts also re-exports
// server-only Prisma code, which breaks the client bundle for this component.
import { UserMenu } from '@/entities/user/ui/user-menu'
import { LogoutButton } from '@/features/auth'

// Project workspaces live under /editor/{id}/{chat|canvas}; highlight the entry the user came through.
const PROJECT_TAB = /^\/editor\/[^/]+\/(chat|canvas)(\/|$)/

const isAiChatActive = (pathname: string) =>
    pathname === '/editor' || PROJECT_TAB.exec(pathname)?.[1] === 'chat'

const isCanvasActive = (pathname: string) =>
    pathname === '/canvas' || PROJECT_TAB.exec(pathname)?.[1] === 'canvas'

const NAV_GROUPS: NavGroupConfig[] = [
    {
        label: 'Create',
        items: [
            { title: 'AI Chat', url: '/editor', icon: Sparkles, testId: 'nav-ai-chat', isActive: isAiChatActive },
            { title: 'Editor', url: '/canvas', icon: LayoutTemplate, testId: 'nav-canvas', isActive: isCanvasActive },
            { title: 'Transform Images', url: '/generate-image', icon: Image },
            { title: 'Collage', url: '/collage', icon: Layers },
        ],
    },
    {
        label: 'Social tools',
        items: [
            { title: 'Meme generator', url: '/tools/meme', icon: Laugh, testId: 'nav-tool-meme' },
            { title: 'Thumbnail maker', url: '/tools/thumbnail', icon: MonitorPlay, testId: 'nav-tool-thumbnail' },
            { title: 'Banner maker', url: '/tools/banner', icon: RectangleHorizontal, testId: 'nav-tool-banner' },
            { title: 'Social formats', url: '/tools/formats', icon: GalleryHorizontalEnd, testId: 'nav-tool-formats' },
        ],
    },
    {
        label: 'Library',
        items: [{ title: 'Gallery', url: '/gallery', icon: GalleryHorizontal }],
    },
    {
        label: 'Account',
        items: [
            { title: 'Wallet', url: '/wallet', icon: Wallet },
            { title: 'Account', url: '/account', icon: UserCog },
        ],
    },
]

const LEGAL_GROUP: NavGroupConfig = {
    items: [
        {
            title: 'Legal',
            url: '/terms-of-service',
            icon: Scale,
            isActive: () => false,
            items: [
                { title: 'Terms of Service', url: '/terms-of-service' },
                { title: 'Privacy Policy', url: '/privacy-policy' },
                { title: 'Cookie Policy', url: '/cookie-policy' },
                { title: 'Return Policy', url: '/return-policy' },
            ],
        },
    ],
}

export function SidebarVariant01({ ...props }: React.ComponentProps<typeof Sidebar>) {
    return (
        <Sidebar variant="inset" collapsible="icon" data-testid="app-sidebar" {...props}>
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem className="flex items-center gap-1 group-data-[collapsible=icon]:flex-col">
                        <SidebarMenuButton className="flex-1 rounded-[unset]" size="lg" asChild>
                            <div className="flex items-center gap-2 p-0!">
                                <div className="group-data-[collapsible=icon]:*:size-8 group-data-[collapsible=icon]:*:rounded-lg group-data-[collapsible=icon]:*:p-1.5">
                                    <Logo aria-hidden="true" />
                                </div>
                                <h2 className="font-bold text-2xl">UseSketch</h2>
                            </div>
                        </SidebarMenuButton>
                        <SidebarTrigger data-testid="sidebar-toggle" className="shrink-0 text-muted-foreground" />
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                {NAV_GROUPS.map((group) => (
                    <NavGroup key={group.label ?? group.items[0]?.title} {...group} />
                ))}
            </SidebarContent>

            <SidebarFooter>
                <NavGroup {...LEGAL_GROUP} />
                <div className="flex items-center justify-between gap-2 px-2 py-2 group-data-[collapsible=icon]:hidden">
                    <div className="min-w-0">
                        <UserMenu />
                    </div>
                    <LogoutButton size="sm" />
                </div>
            </SidebarFooter>
            <SidebarRail />
        </Sidebar>
    )
}
