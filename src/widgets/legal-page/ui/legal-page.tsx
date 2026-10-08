import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/css/utils'
import { LEGAL_DOCUMENTS } from '../model/legal-docs'

export type LegalSection = {
    /** anchor, kebab-case */
    id: string
    title: string
    /** the section's existing prose/lists, unchanged */
    body: ReactNode
}

type LegalPageProps = {
    title: string
    /**
     * The page's existing date line, including its own label
     * (e.g. "Effective date: January 26, 2026"). Kept verbatim so the
     * wording of each policy is never altered.
     */
    lastUpdated: string
    /** the un-headed lead paragraphs some pages open with */
    intro?: ReactNode
    sections: LegalSection[]
}

const proseClasses = cn(
    'max-w-[68ch] space-y-4 text-base leading-relaxed text-foreground',
    '[&_p]:leading-relaxed',
    '[&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6',
    '[&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6',
    '[&_li]:leading-relaxed',
    '[&_a]:font-medium [&_a]:text-primary [&_a]:underline hover:[&_a]:no-underline',
    '[&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em]',
    '[&_table_code]:bg-transparent [&_table_code]:px-0',
)

export function LegalPage({ title, lastUpdated, intro, sections }: LegalPageProps) {
    const otherDocuments = LEGAL_DOCUMENTS

    return (
        <main className="min-h-screen bg-background">
            <div className="container mx-auto px-4 py-16 sm:py-20">
                <div className="mx-auto max-w-5xl">
                    <header className="max-w-[68ch]">
                        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
                            {title}
                        </h1>
                        <p className="mt-4 text-sm text-muted-foreground">{lastUpdated}</p>
                        {intro ? (
                            <div className="mt-6 space-y-4 text-lg leading-relaxed text-foreground">
                                {intro}
                            </div>
                        ) : null}
                    </header>

                    <div className="mt-12 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12">
                        <nav
                            aria-label="Table of contents"
                            data-testid="legal-toc"
                            className="mb-10 lg:mb-0"
                        >
                            <div className="lg:sticky lg:top-24">
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    On this page
                                </p>
                                <ul className="mt-4 space-y-1 border-l border-border">
                                    {sections.map((section) => (
                                        <li key={section.id}>
                                            <a
                                                href={`#${section.id}`}
                                                className="-ml-px block border-l-2 border-transparent py-1.5 pl-4 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:border-primary focus-visible:text-foreground"
                                            >
                                                {section.title}
                                            </a>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </nav>

                        <div className="min-w-0">
                            {sections.map((section) => (
                                <section
                                    key={section.id}
                                    id={section.id}
                                    className="group scroll-mt-24 border-t border-border/60 py-10 first:border-t-0 first:pt-0"
                                >
                                    <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                                        {section.title}
                                        <a
                                            href={`#${section.id}`}
                                            aria-label={`Link to section: ${section.title}`}
                                            className="ml-2 text-primary opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                                        >
                                            #
                                        </a>
                                    </h2>
                                    <div className={cn('mt-4', proseClasses)}>{section.body}</div>
                                </section>
                            ))}
                        </div>
                    </div>

                    <div className="mt-16 border-t border-border pt-8">
                        <p className="text-sm font-semibold text-foreground">
                            Other legal documents
                        </p>
                        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                            {otherDocuments.map((doc) => {
                                const isCurrent = doc.title === title
                                return (
                                    <li key={doc.href}>
                                        {isCurrent ? (
                                            <span
                                                aria-current="page"
                                                className="text-muted-foreground"
                                            >
                                                {doc.title} (current)
                                            </span>
                                        ) : (
                                            <a
                                                href={doc.href}
                                                className="font-medium text-primary underline hover:no-underline"
                                            >
                                                {doc.title}
                                            </a>
                                        )}
                                    </li>
                                )
                            })}
                        </ul>
                        <p className="mt-4 text-sm text-muted-foreground">
                            Questions about this policy? Email{' '}
                            <a href="mailto:info@usesketch.net" className="underline">
                                info@usesketch.net
                            </a>
                            .
                        </p>
                    </div>
                </div>
            </div>
        </main>
    )
}
