'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutTemplate, Sparkles } from 'lucide-react'
import { Button } from '@/shared/ui/button'

const TABS = [
    { id: 'chat', label: 'AI Chat', icon: Sparkles, description: 'Generate & edit with prompts' },
    { id: 'canvas', label: 'Canvas', icon: LayoutTemplate, description: 'Arrange, add text, export' },
] as const

export function WorkspaceTabs({ projectId }: { projectId: string }) {
    const pathname = usePathname()
    const activeTab = pathname.replace(/\/+$/, '').split('/').pop()

    return (
        <nav aria-label="Workspace" className="flex items-center gap-1 rounded-lg bg-muted p-1">
            {TABS.map((tab) => {
                const isActive = activeTab === tab.id
                const Icon = tab.icon
                return (
                    <Button
                        key={tab.id}
                        asChild
                        size="sm"
                        variant="ghost"
                        className={
                            isActive
                                ? 'bg-background text-foreground shadow-xs hover:bg-background'
                                : 'text-muted-foreground'
                        }
                    >
                        <Link
                            href={`/editor/${projectId}/${tab.id}`}
                            aria-current={isActive ? 'page' : undefined}
                            title={tab.description}
                            data-testid={`workspace-tab-${tab.id}`}
                        >
                            <Icon /> {tab.label}
                            <span className="sr-only"> — {tab.description}</span>
                        </Link>
                    </Button>
                )
            })}
        </nav>
    )
}
