'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, UserCog, Zap } from 'lucide-react'
import { Logo } from '@/shared/components/logo/logo'
import { LogoutButton } from '@/features/auth'
import { useProjects } from '../model/use-projects'

type EditorSidebarProps = {
    activeProjectId?: string
    balance: number
}

export function EditorSidebar({ activeProjectId, balance }: EditorSidebarProps) {
    const router = useRouter()
    const { projects, isLoading, remove } = useProjects()
    const [confirmingId, setConfirmingId] = useState<string | null>(null)

    const handleDelete = async (id: string) => {
        setConfirmingId(null)
        await remove(id)
        if (id === activeProjectId) router.push('/editor')
    }

    return (
        <aside
            className="flex h-screen w-64 shrink-0 flex-col border-r border-neutral-800 bg-neutral-950"
            data-testid="editor-sidebar"
        >
            <div className="flex items-center gap-2 px-4 py-4">
                <Logo width={24} height={24} />
                <span className="text-sm font-semibold">UseSketch</span>
            </div>

            <div className="px-3">
                <Link
                    href="/editor"
                    className="flex items-center gap-2 rounded-lg border border-neutral-700 px-3 py-2 text-sm font-medium hover:bg-neutral-900"
                    data-testid="editor-new-edit"
                >
                    <Plus className="h-4 w-4" /> New edit
                </Link>
            </div>

            <div className="mt-4 flex-1 overflow-y-auto px-3">
                <p className="px-1 pb-2 text-xs uppercase tracking-widest text-neutral-500">
                    Sessions
                </p>
                {isLoading && <p className="px-1 text-sm text-neutral-500">Loading...</p>}
                {!isLoading && projects.length === 0 && (
                    <p className="px-1 text-sm text-neutral-500">No sessions yet</p>
                )}
                <ul className="space-y-1">
                    {projects.map((project) => (
                        <li key={project.id} className="group relative" data-testid="editor-session">
                            <Link
                                href={`/editor/${project.id}`}
                                className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-neutral-900 ${
                                    project.id === activeProjectId ? 'bg-neutral-900' : ''
                                }`}
                            >
                                <span className="h-8 w-8 shrink-0 overflow-hidden rounded bg-neutral-800">
                                    {project.thumbnailUrl && (
                                        <img
                                            src={project.thumbnailUrl}
                                            alt=""
                                            className="h-full w-full object-cover"
                                        />
                                    )}
                                </span>
                                <span className="truncate">{project.name}</span>
                            </Link>
                            {confirmingId === project.id ? (
                                <span className="absolute right-1 top-1.5 flex gap-1 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => setConfirmingId(null)}
                                        className="rounded bg-neutral-800 px-1.5 py-0.5"
                                    >
                                        No
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(project.id)}
                                        className="rounded bg-rose-600 px-1.5 py-0.5 text-white"
                                        data-testid="session-delete-confirm"
                                    >
                                        Yes
                                    </button>
                                </span>
                            ) : (
                                <button
                                    type="button"
                                    aria-label="Delete session"
                                    onClick={() => setConfirmingId(project.id)}
                                    className="absolute right-1 top-1.5 hidden rounded p-1 text-neutral-500 hover:text-rose-500 group-hover:block"
                                    data-testid="session-delete"
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            </div>

            <div className="space-y-2 border-t border-neutral-800 p-3">
                <div className="flex items-center justify-between px-1 text-sm">
                    <span className="text-neutral-400">Credits</span>
                    <span className="flex items-center gap-1 font-semibold" data-testid="editor-credits">
                        <Zap className="h-4 w-4 text-amber-400" /> {balance}
                    </span>
                </div>
                <Link
                    href="/wallet"
                    className="block rounded-lg bg-neutral-100 px-3 py-2 text-center text-sm font-semibold text-neutral-900 hover:bg-white"
                >
                    Buy credits
                </Link>
                <Link
                    href="/account"
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-400 hover:bg-neutral-900"
                >
                    <UserCog className="h-4 w-4" /> Account
                </Link>
                <LogoutButton
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start gap-2 px-3 text-neutral-400 hover:bg-neutral-900 hover:text-neutral-100"
                />
            </div>
        </aside>
    )
}
