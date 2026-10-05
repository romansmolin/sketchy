'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronRight, type LucideIcon } from 'lucide-react'

import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuItem,
    SidebarMenuButton,
    SidebarMenuAction,
    SidebarMenuSub,
    SidebarMenuSubItem,
    SidebarMenuSubButton,
} from '@/shared/ui/sidebar'
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@radix-ui/react-collapsible'

export type NavItem = {
    title: string
    url: string
    icon: LucideIcon
    testId?: string
    /** Custom active rule; defaults to "pathname starts with url". */
    isActive?: (pathname: string) => boolean
    items?: { title: string; url: string }[]
}

export type NavGroupConfig = {
    label?: string
    items: NavItem[]
}

const matchesUrl = (pathname: string, url: string) => pathname === url || pathname.startsWith(`${url}/`)

export function NavGroup({ label, items }: NavGroupConfig) {
    const pathname = usePathname()

    return (
        <SidebarGroup>
            {label && <SidebarGroupLabel>{label}</SidebarGroupLabel>}
            <SidebarMenu>
                {items.map((item) => {
                    const active = item.isActive ? item.isActive(pathname) : matchesUrl(pathname, item.url)
                    const subActive = item.items?.some((sub) => matchesUrl(pathname, sub.url)) ?? false

                    return (
                        <Collapsible key={item.title} asChild defaultOpen={subActive}>
                            <SidebarMenuItem>
                                <SidebarMenuButton asChild tooltip={item.title} isActive={active || subActive}>
                                    <Link href={item.url} data-testid={item.testId}>
                                        <item.icon />
                                        <span>{item.title}</span>
                                    </Link>
                                </SidebarMenuButton>
                                {item.items?.length ? (
                                    <>
                                        <CollapsibleTrigger asChild>
                                            <SidebarMenuAction className="data-[state=open]:rotate-90">
                                                <ChevronRight />
                                                <span className="sr-only">Toggle</span>
                                            </SidebarMenuAction>
                                        </CollapsibleTrigger>
                                        <CollapsibleContent>
                                            <SidebarMenuSub>
                                                {item.items.map((subItem) => (
                                                    <SidebarMenuSubItem key={subItem.title}>
                                                        <SidebarMenuSubButton
                                                            asChild
                                                            isActive={matchesUrl(pathname, subItem.url)}
                                                        >
                                                            <Link href={subItem.url}>
                                                                <span>{subItem.title}</span>
                                                            </Link>
                                                        </SidebarMenuSubButton>
                                                    </SidebarMenuSubItem>
                                                ))}
                                            </SidebarMenuSub>
                                        </CollapsibleContent>
                                    </>
                                ) : null}
                            </SidebarMenuItem>
                        </Collapsible>
                    )
                })}
            </SidebarMenu>
        </SidebarGroup>
    )
}
