'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import axios from 'axios'
import { format } from 'date-fns'
import { toast } from 'sonner'
import {
    MAX_DEMO_PAYMENT_ROWS,
    generateDemoActivity,
    maxDemoLastDate,
    type DemoActivityRow,
    type DemoPaymentRow,
} from '@/entities/admin/model/demo-data'
import { ArrowDownToLine, ArrowUpRight, Bot, Check, Coins, CreditCard, EyeOff, ImageIcon, Layers2, LayoutDashboard, Mail, MessageSquare, PanelsTopLeft, RefreshCw, ScanLine, Smile, Sparkles, Wallet, WandSparkles } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { Input } from '@/shared/ui/input'
import { DatePicker } from '@/shared/ui/date-picker'
import { Label } from '@/shared/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'
import { generateDemoReport } from '../api/client/services/demo-report.service'

const DEFAULT_FORM = { email: '', firstDate: '', lastDate: '', tokens: '', bought: '', rows: '', aiChat: '', editor: '', transform: '', collage: '', meme: '', thumbnail: '', banner: '', social: '', paymentRows: '1' }
const FEATURES = [
    ['aiChat', 'AI Chat', MessageSquare, 'tokens spent'], ['editor', 'Editor', PanelsTopLeft, 'images created'],
    ['transform', 'Transform Images', WandSparkles, 'images processed'], ['collage', 'Collage', Layers2, 'collages created'],
    ['meme', 'Meme generator', Smile, 'memes created'], ['thumbnail', 'Thumbnail maker', ImageIcon, 'thumbnails created'],
    ['banner', 'Banner maker', ScanLine, 'banners created'], ['social', 'Social formats', LayoutDashboard, 'images created'],
] as const

type FormKey = keyof typeof DEFAULT_FORM
type PaymentDraft = { id: string; date: string; amount: string; currency: string; tokens: string; status: string }

const errorMessage = (error: unknown) =>
    (axios.isAxiosError(error) && error.response?.data?.error?.message) ||
    (error instanceof Error ? error.message : 'Something went wrong')

export const DemoGenerator = () => {
    const [form, setForm] = useState(DEFAULT_FORM)
    const [activity, setActivity] = useState<DemoActivityRow[] | null>(null)
    const [showAllActivity, setShowAllActivity] = useState(false)
    const [report, setReport] = useState<typeof DEFAULT_FORM | null>(null)
    const [hidden, setHidden] = useState(false)
    const [payments, setPayments] = useState<DemoPaymentRow[] | null>(null)
    const [paymentDrafts, setPaymentDrafts] = useState<PaymentDraft[] | null>(null)
    const [isDownloading, setIsDownloading] = useState(false)
    const abortRef = useRef<AbortController | null>(null)

    // Stop polling when the page is left.
    useEffect(() => () => abortRef.current?.abort(), [])

    const field = (key: FormKey) => ({
        value: form[key],
        onChange: (event: { target: { value: string } }) =>
            setForm((current) => ({ ...current, [key]: event.target.value })),
    })

    const handleGenerate = (event: FormEvent) => {
        event.preventDefault()
        try {
            if (!form.firstDate || !form.lastDate) throw new Error('Choose a first and last date')
            if (!Number.isSafeInteger(Number(form.bought)) || Number(form.bought) < 0) throw new Error('Tokens bought must be a non-negative whole number')
            if (Number(form.tokens) > Number(form.bought)) throw new Error('Tokens spent cannot exceed tokens bought')
            const generated = generateDemoActivity({
                firstDate: form.firstDate,
                lastDate: form.lastDate,
                tokens: Number(form.tokens),
                rows: Number(form.rows),
            })
            setActivity(generated)
            setShowAllActivity(false)
            setReport({ ...form })
        } catch (error) {
            toast.error(errorMessage(error))
        }
    }

    const handleGeneratePaymentRows = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        const count = Number(form.paymentRows)
        if (!Number.isInteger(count) || count < 1 || count > MAX_DEMO_PAYMENT_ROWS) {
            toast.error(`Rows count must be between 1 and ${MAX_DEMO_PAYMENT_ROWS}`)
            return
        }
        setPaymentDrafts(Array.from({ length: count }, () => ({
            id: `gen_${crypto.randomUUID().replaceAll('-', '')}`,
            date: format(new Date(), 'yyyy-MM-dd'), amount: '1.00', currency: 'GBP', tokens: '100', status: 'Successful',
        })))
        setPayments(null)
    }

    const handleReset = () => {
        abortRef.current?.abort()
        setIsDownloading(false)
        setForm((current) => ({ ...DEFAULT_FORM, paymentRows: current.paymentRows }))
        setActivity(null)
        setShowAllActivity(false)
        setReport(null)
    }

    const updatePaymentDraft = (index: number, key: keyof Omit<PaymentDraft, 'id'>, value: string) => {
        setPaymentDrafts((drafts) => drafts?.map((draft, i) => i === index ? { ...draft, [key]: value } : draft) ?? null)
    }

    const createPaymentRows = (): DemoPaymentRow[] | null => {
        if (!paymentDrafts) return null
        if (paymentDrafts.some((draft) => !draft.date)) {
            toast.error('Choose a date for each payment')
            return null
        }
        const rows = paymentDrafts.map((draft) => {
            const [year, month, day] = draft.date.split('-')
            return {
                id: draft.id,
                date: `${day}.${month}.${year}`,
                amountCents: Math.round(Number(draft.amount) * 100),
                currency: draft.currency.trim().toUpperCase(),
                tokens: Number(draft.tokens),
                status: draft.status.trim(),
            }
        })
        if (rows.some((row) => !Number.isSafeInteger(row.amountCents) || row.amountCents <= 0 || !Number.isFinite(row.tokens) || row.tokens <= 0 || !/^[A-Z]{3}$/.test(row.currency) || !row.status)) {
            toast.error('Enter a positive amount and token count, a three-letter currency, and a status for each payment')
            return null
        }
        return rows
    }

    const handleCreatePaymentTable = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        const rows = createPaymentRows()
        if (rows) setPayments(rows)
    }

    const handleHide = () => {
        if (paymentDrafts) {
            const rows = createPaymentRows()
            if (!rows) return
            setPayments(rows)
        }
        setHidden(true)
    }

    const handleDownload = async () => {
        const source = report ?? form
        if (!source.email || !source.firstDate || !source.lastDate) {
            toast.error('Enter an email and date range to download the report')
            return
        }
        const controller = new AbortController()
        abortRef.current = controller
        setIsDownloading(true)
        try {
            const base64 = await generateDemoReport(
                { email: source.email, period: `${source.firstDate} - ${source.lastDate}`, activity, payments },
                controller.signal,
            )
            const link = document.createElement('a')
            link.href = `data:application/pdf;base64,${base64}`
            link.download = 'report.pdf'
            link.click()
        } catch (error) {
            if (!controller.signal.aborted) toast.error(errorMessage(error))
        } finally {
            if (!controller.signal.aborted) setIsDownloading(false)
        }
    }

    return (
        <section className="mx-auto w-full max-w-[1440px] space-y-8 pb-10" data-testid="demo-generator">
            {!hidden && <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary">Workspace / Admin</p>
                    <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">Admin dashboard</h1>
                    <p className="mt-2 text-sm text-muted-foreground">Configure a customer overview and review their activity.</p>
                </div>
            </div>}
            {!hidden && <Card className="gap-0 overflow-hidden border-border/70 py-0 shadow-sm">
                <CardHeader className="border-b border-border/60 bg-muted/30 px-6 py-5 sm:px-7">
                    <div className="flex items-center gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary"><Sparkles className="size-5" /></span>
                        <div><CardTitle className="text-base">Dashboard configuration</CardTitle>
                        <CardDescription className="mt-1">Set up the account overview and activity below.</CardDescription></div>
                    </div>
                    <CardAction className="flex gap-2">
                        <Button type="button" variant="outline" onClick={handleHide} disabled={!report && !payments}><EyeOff /> Hide</Button>
                        <Button
                            data-testid="demo-download"
                            disabled={isDownloading || !(activity?.length || payments?.length)}
                            onClick={handleDownload}
                        >
                            <ArrowDownToLine /> {isDownloading ? 'Generating report…' : 'Download PDF'}
                        </Button>
                    </CardAction>
                </CardHeader>
                <CardContent className="px-6 py-6 sm:px-7">
                    <form onSubmit={handleGenerate} className="grid gap-x-4 gap-y-5 md:grid-cols-4">
                        <div className="md:col-span-4"><h2 className="text-sm font-semibold">Account details</h2><p className="mt-1 text-xs text-muted-foreground">Set the user and reporting period (up to six months).</p></div>
                        <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="demo-email">Email</Label>
                            <Input id="demo-email" data-testid="demo-email" type="email" required {...field('email')} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="demo-first-date">First date</Label>
                            <DatePicker id="demo-first-date" data-testid="demo-first-date" value={form.firstDate}
                                onChange={(value) => setForm((current) => ({ ...current, firstDate: value }))} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="demo-last-date">Last date</Label>
                            <DatePicker id="demo-last-date" data-testid="demo-last-date" value={form.lastDate}
                                min={form.firstDate || undefined} max={maxDemoLastDate(form.firstDate)}
                                onChange={(value) => setForm((current) => ({ ...current, lastDate: value }))} />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="demo-tokens">Tokens spent</Label>
                            <Input
                                id="demo-tokens"
                                data-testid="demo-tokens"
                                type="number"
                                min={0}
                                step={1}
                                required
                                {...field('tokens')}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="demo-bought">Tokens bought</Label>
                            <Input id="demo-bought" data-testid="demo-bought" type="number" min={0} step={1} required {...field('bought')} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="demo-rows">Generation rows</Label>
                            <Input id="demo-rows" data-testid="demo-rows" type="number" min={0} max={10000} step={1} required {...field('rows')} />
                        </div>
                        <div className="border-t border-border/60 pt-5 md:col-span-4"><h2 className="text-sm font-semibold">Feature usage</h2><p className="mt-1 text-xs text-muted-foreground">Enter the total activity for each tool.</p></div>
                        {FEATURES.map(([key, label]) => (
                            <div className="space-y-2" key={key}>
                                <Label htmlFor={`demo-${key}`}>{label}</Label>
                                <Input id={`demo-${key}`} type="number" min={0} step={1} required {...field(key)} />
                            </div>
                        ))}
                        <div className="flex flex-wrap items-center gap-3 border-t border-border/60 pt-5 md:col-span-4">
                            <Button type="submit" data-testid="demo-generate">
                                <Sparkles /> Generate dashboard
                            </Button>
                            <Button type="button" variant="outline" data-testid="demo-reset" onClick={handleReset}>
                                <RefreshCw /> Reset
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>}

            {!hidden && <Card className="gap-0 border-border/70 py-0 shadow-sm">
                <CardHeader className="px-6 pt-6 sm:px-7"><div className="flex items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary"><CreditCard className="size-5" /></span><div><CardTitle className="text-base">Payment configuration</CardTitle><CardDescription className="mt-1">Add transactions to the payment history.</CardDescription></div></div></CardHeader>
                <CardContent className="px-6 py-6 sm:px-7">
                    <form onSubmit={handleGeneratePaymentRows} className="flex flex-wrap items-end gap-3">
                        <div className="space-y-2">
                            <Label htmlFor="demo-payment-rows">Rows count</Label>
                            <Input id="demo-payment-rows" data-testid="demo-payment-rows" type="number" min={1}
                                max={MAX_DEMO_PAYMENT_ROWS} step={1} required {...field('paymentRows')} />
                        </div>
                        <Button type="submit" data-testid="generate-payment-rows">Generate rows</Button>
                    </form>
                </CardContent>
            </Card>}

            {!hidden && paymentDrafts && (
                <Card className="border-border/70 shadow-sm">
                    <CardHeader><CardTitle className="text-base">Payment configuration</CardTitle><CardDescription>Fill in each transaction, then create the table.</CardDescription></CardHeader>
                    <CardContent>
                        <form onSubmit={handleCreatePaymentTable}>
                            <div className="overflow-x-auto">
                                <Table className="w-full text-sm" data-testid="payment-input-table">
                                    <TableHeader><TableRow className="text-left text-muted-foreground">
                                        <TableHead>ID</TableHead><TableHead>Date</TableHead>
                                        <TableHead>Amount</TableHead><TableHead>Currency</TableHead>
                                        <TableHead>Tokens</TableHead><TableHead>Status</TableHead>
                                    </TableRow></TableHeader>
                                    <TableBody>{paymentDrafts.map((draft, index) => (
                                        <TableRow key={draft.id}>
                                            <TableCell className="py-2 pr-4 font-mono text-xs">{draft.id}</TableCell>
                                            <TableCell className="py-2 pr-4"><DatePicker aria-label={`Date ${index + 1}`} value={draft.date} onChange={(value) => updatePaymentDraft(index, 'date', value)} /></TableCell>
                                            <TableCell className="py-2 pr-4"><Input aria-label={`Amount ${index + 1}`} type="number" min="0.01" step="0.01" required value={draft.amount} onChange={(e) => updatePaymentDraft(index, 'amount', e.target.value)} /></TableCell>
                                            <TableCell className="py-2 pr-4"><Select value={draft.currency} onValueChange={(value) => updatePaymentDraft(index, 'currency', value)}>
                                                <SelectTrigger aria-label={`Currency ${index + 1}`} className="w-28"><SelectValue /></SelectTrigger>
                                                <SelectContent>{['GBP', 'EUR', 'USD'].map((currency) => <SelectItem key={currency} value={currency}>{currency}</SelectItem>)}</SelectContent>
                                            </Select></TableCell>
                                            <TableCell className="py-2 pr-4"><Input aria-label={`Tokens ${index + 1}`} type="number" min="0" step="any" required value={draft.tokens} onChange={(e) => updatePaymentDraft(index, 'tokens', e.target.value)} /></TableCell>
                                            <TableCell className="py-2 pr-4"><Select value={draft.status} onValueChange={(value) => updatePaymentDraft(index, 'status', value)}>
                                                <SelectTrigger aria-label={`Status ${index + 1}`} className="w-36"><SelectValue /></SelectTrigger>
                                                <SelectContent>{['Created', 'Pending', 'Successful', 'Failed', 'Declined', 'Expired', 'Error'].map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}</SelectContent>
                                            </Select></TableCell>
                                        </TableRow>
                                    ))}</TableBody>
                                </Table>
                            </div>
                            <Button type="submit" className="mt-4">Create table</Button>
                        </form>
                    </CardContent>
                </Card>
            )}

            {report && activity && (
                <div className="space-y-8">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary">Customer overview</p>
                            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Account dashboard</h2>
                            <p className="mt-2 text-sm text-muted-foreground">A snapshot of account activity and token usage.</p>
                        </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-testid="demo-summary">
                        {[
                            { label: 'User email', value: report.email, icon: Mail, detail: 'Account email' },
                            { label: 'Tokens bought', value: report.bought, icon: CreditCard, detail: 'Total purchased' },
                            { label: 'Tokens spent', value: report.tokens, icon: Coins, detail: 'Total used' },
                            { label: 'Current Tokens', value: String(Number(report.bought) - Number(report.tokens)), icon: Wallet, detail: 'Available balance' },
                        ].map(({ label, value, icon: Icon, detail }) => (
                            <Card key={label} className="gap-0 border-border/70 py-0 shadow-sm">
                                <CardHeader className="flex flex-row items-center justify-between gap-3 px-5 pt-5">
                                    <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-4" /></span>
                                </CardHeader>
                                <CardContent className="px-5 pb-5 pt-4"><p className="break-all text-xl font-semibold tracking-tight sm:text-2xl">{value}</p><p className="mt-1.5 text-xs text-muted-foreground">{detail}</p></CardContent>
                            </Card>
                        ))}
                    </div>
                    <div>
                        <div className="mb-4"><h2 className="text-lg font-semibold tracking-tight">Feature usage</h2><p className="mt-1 text-sm text-muted-foreground">Activity across your creative tools.</p></div>
                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-testid="demo-usage">
                            {FEATURES.map(([key, label, Icon, detail]) => (
                                <Card key={key} className="gap-0 border-border/70 py-0 shadow-sm transition-colors hover:border-primary/50">
                                    <CardHeader className="flex flex-row items-center gap-3 px-5 pt-5"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-primary"><Icon className="size-5" /></span><CardTitle className="text-sm font-medium">{label}</CardTitle></CardHeader>
                                    <CardContent className="px-5 pb-5 pt-5"><p className="text-2xl font-semibold tracking-tight">{report[key]}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></CardContent>
                                </Card>
                            ))}
                        </div>
                    </div>
                    <Card className="gap-0 overflow-hidden border-border/70 py-0 shadow-sm">
                        <CardHeader className="flex flex-row items-center justify-between gap-4 px-6 py-5"><div><CardTitle className="text-lg">Recent Generations</CardTitle><CardDescription className="mt-1">The latest completed activity for this account.</CardDescription></div><span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">{activity.length} total</span></CardHeader>
                        <CardContent className="px-6 pb-6">
                            {activity.length === 0 ? <div className="rounded-xl border border-dashed border-border py-10 text-center"><Bot className="mx-auto mb-3 size-6 text-primary" /><p className="text-sm text-muted-foreground">No generations yet</p></div> : (
                                <Table data-testid="demo-activity-table">
                                    <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Generation ID</TableHead><TableHead>Tokens</TableHead><TableHead>Type</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                                    <TableBody>{(showAllActivity ? activity : activity.slice(0, 10)).map((row) => (
                                        <TableRow key={row.id}>
                                            <TableCell className="py-3 font-mono text-xs font-medium">{row.id}</TableCell><TableCell className="py-3 tabular-nums">{row.tokens}</TableCell>
                                            <TableCell className="py-3">{row.type}</TableCell>
                                            <TableCell className="py-3"><span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300"><Check className="size-3" /> Completed</span></TableCell>
                                            <TableCell className="py-3 text-right">
                                                <Button type="button" variant="ghost" size="sm">More information <ArrowUpRight /></Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}</TableBody>
                                </Table>
                            )}
                            {activity.length > 10 && !showAllActivity && <div className="mt-4 flex justify-end"><Button type="button" variant="outline" onClick={() => setShowAllActivity(true)}>See more</Button></div>}
                        </CardContent>
                    </Card>
                </div>
            )}


            {(report || payments) && (
                <Card className="gap-0 overflow-hidden border-border/70 py-0 shadow-sm" data-testid="demo-payment-history">
                    <CardHeader className="flex flex-row items-center justify-between gap-4 px-6 py-5">
                        <div><CardTitle className="text-lg">Payment History</CardTitle>
                        <CardDescription className="mt-1">Payment transactions linked to this account.</CardDescription></div>
                        <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">{payments?.length ?? 0} records</span>
                    </CardHeader>
                    <CardContent className="overflow-x-auto px-6 pb-6">
                        {payments?.length ? <Table className="w-full text-sm" data-testid="demo-payments-table">
                            <TableHeader>
                                <TableRow className="border-b text-left text-muted-foreground">
                                    <TableHead>ID</TableHead>
                                    <TableHead>Date</TableHead>
                                    <TableHead>Amount</TableHead>
                                    <TableHead>Currency</TableHead>
                                    <TableHead className="text-center">Tokens</TableHead>
                                    <TableHead className="py-2 font-medium">Status</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {payments.map((row) => (
                                    <TableRow key={row.id} className="border-b last:border-0">
                                        <TableCell className="py-2 pr-4 font-mono text-xs text-muted-foreground">{row.id}</TableCell>
                                        <TableCell className="py-2 pr-4">{row.date}</TableCell>
                                        <TableCell className="py-2 pr-4">{(row.amountCents / 100).toFixed(2)}</TableCell>
                                        <TableCell className="py-2 pr-4">{row.currency}</TableCell>
                                        <TableCell className="py-2 pr-4 text-center">{row.tokens}</TableCell>
                                        <TableCell className="py-2">
                                            {row.status}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table> : <p className="py-4 text-sm text-muted-foreground">No payments yet</p>}
                    </CardContent>
                </Card>
            )}
        </section>
    )
}
