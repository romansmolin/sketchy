'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import axios from 'axios'
import { toast } from 'sonner'
import {
    DEMO_MARK,
    MAX_DEMO_PAYMENT_ROWS,
    generateDemoActivity,
    generateDemoPayments,
    maxDemoLastDate,
    type DemoActivityRow,
    type DemoPaymentRow,
} from '@/entities/admin/model/demo-data'
import { GenericCard } from '@/shared/components'
import { Button } from '@/shared/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { generateDemoReport } from '../api/client/services/demo-report.service'

const DEFAULT_FORM = { email: '', firstDate: '', lastDate: '', tokens: '', paymentRows: '' }

type FormKey = keyof typeof DEFAULT_FORM

const errorMessage = (error: unknown) =>
    (axios.isAxiosError(error) && error.response?.data?.error?.message) ||
    (error instanceof Error ? error.message : 'Something went wrong')

const headCell = 'py-2 pr-4 font-medium'

export const DemoGenerator = () => {
    const [form, setForm] = useState(DEFAULT_FORM)
    const [activity, setActivity] = useState<DemoActivityRow[] | null>(null)
    const [payments, setPayments] = useState<DemoPaymentRow[] | null>(null)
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
        if (!form.tokens && !form.paymentRows) {
            toast.error('Fill in Tokens spend, Payment rows, or both')
            return
        }
        try {
            // Generate both before storing either, so a failure never leaves a half-updated report.
            const nextActivity = form.tokens
                ? generateDemoActivity({
                      firstDate: form.firstDate,
                      lastDate: form.lastDate,
                      tokens: Number(form.tokens),
                  })
                : null
            const nextPayments = form.paymentRows
                ? generateDemoPayments(Number(form.paymentRows), form.firstDate, form.lastDate)
                : null
            setActivity(nextActivity)
            setPayments(nextPayments)
        } catch (error) {
            toast.error(errorMessage(error))
        }
    }

    const handleReset = () => {
        abortRef.current?.abort()
        setIsDownloading(false)
        setForm(DEFAULT_FORM)
        setActivity(null)
        setPayments(null)
    }

    const handleDownload = async () => {
        const controller = new AbortController()
        abortRef.current = controller
        setIsDownloading(true)
        try {
            const base64 = await generateDemoReport(
                { email: form.email, period: `${form.firstDate} - ${form.lastDate}`, activity, payments },
                controller.signal,
            )
            const link = document.createElement('a')
            link.href = `data:application/pdf;base64,${base64}`
            link.download = 'demo-report.pdf'
            link.click()
        } catch (error) {
            if (!controller.signal.aborted) toast.error(errorMessage(error))
        } finally {
            if (!controller.signal.aborted) setIsDownloading(false)
        }
    }

    return (
        <section className="space-y-6" data-testid="demo-generator">
            <Card>
                <CardHeader>
                    <CardTitle className="text-xl">Demo report</CardTitle>
                    <CardDescription>
                        Spreads the token spend and payments evenly over a period of up to 6 months, priced from the
                        live price list. Every page is marked “{DEMO_MARK}”.
                    </CardDescription>
                    <CardAction>
                        <Button
                            data-testid="demo-download"
                            disabled={isDownloading || !(activity || payments)}
                            onClick={handleDownload}
                        >
                            {isDownloading ? 'Generating report…' : 'Download PDF'}
                        </Button>
                    </CardAction>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleGenerate} className="grid gap-4 md:grid-cols-4">
                        <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="demo-email">Email</Label>
                            <Input id="demo-email" data-testid="demo-email" type="email" required {...field('email')} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="demo-first-date">First date</Label>
                            <Input
                                id="demo-first-date"
                                data-testid="demo-first-date"
                                type="date"
                                required
                                {...field('firstDate')}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="demo-last-date">Last date</Label>
                            <Input
                                id="demo-last-date"
                                data-testid="demo-last-date"
                                type="date"
                                required
                                min={form.firstDate || undefined}
                                max={maxDemoLastDate(form.firstDate)}
                                {...field('lastDate')}
                            />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="demo-tokens">Tokens spend</Label>
                            <Input
                                id="demo-tokens"
                                data-testid="demo-tokens"
                                type="number"
                                min={3}
                                step={1}
                                {...field('tokens')}
                            />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="demo-payment-rows">Payment rows</Label>
                            <Input
                                id="demo-payment-rows"
                                data-testid="demo-payment-rows"
                                type="number"
                                min={1}
                                max={MAX_DEMO_PAYMENT_ROWS}
                                step={1}
                                {...field('paymentRows')}
                            />
                        </div>
                        <div className="flex gap-3 md:col-span-4">
                            <Button type="submit" data-testid="demo-generate">
                                Generate
                            </Button>
                            <Button type="button" variant="outline" data-testid="demo-reset" onClick={handleReset}>
                                Reset
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>

            {activity && (
                <GenericCard
                    cardTitle="Generation activity"
                    cardDescripiton={`${activity.length} generations · ${activity.at(-1)?.totalSpent} tokens`}
                    cardContent={
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm" data-testid="demo-activity-table">
                                <thead>
                                    <tr className="border-b text-left text-muted-foreground">
                                        <th className={headCell}>#</th>
                                        <th className={headCell}>Date</th>
                                        <th className={headCell}>Time</th>
                                        <th className={headCell}>Type</th>
                                        <th className={`${headCell} text-center`}>Tokens</th>
                                        <th className={headCell}>Amount</th>
                                        <th className={headCell}>Currency</th>
                                        <th className={headCell}>Status</th>
                                        <th className="py-2 text-right font-medium">Total spent</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {activity.map((row) => (
                                        <tr key={row.index} className="border-b last:border-0">
                                            <td className="py-2 pr-4">{row.index}</td>
                                            <td className="py-2 pr-4">{row.date}</td>
                                            <td className="py-2 pr-4">{row.time}</td>
                                            <td className="py-2 pr-4">{row.type}</td>
                                            <td className="py-2 pr-4 text-center">{row.tokens}</td>
                                            <td className="py-2 pr-4">{(row.amountCents / 100).toFixed(2)}</td>
                                            <td className="py-2 pr-4">{row.currency}</td>
                                            <td className="py-2 pr-4">
                                                <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700">
                                                    {row.status}
                                                </span>
                                            </td>
                                            <td className="py-2 text-right font-medium">{row.totalSpent}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    }
                />
            )}

            {payments && (
                <Card>
                    <CardHeader>
                        <CardTitle>
                            Payment History — <span className="text-primary">{payments.length} records</span>
                        </CardTitle>
                        <CardDescription>
                            Payment transactions linked to this account · {DEMO_MARK}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        <table className="w-full text-sm" data-testid="demo-payments-table">
                            <thead>
                                <tr className="border-b text-left text-muted-foreground">
                                    <th className={headCell}>ID</th>
                                    <th className={headCell}>Date</th>
                                    <th className={headCell}>Amount</th>
                                    <th className={headCell}>Currency</th>
                                    <th className={`${headCell} text-center`}>Tokens</th>
                                    <th className="py-2 font-medium">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {payments.map((row) => (
                                    <tr key={row.id} className="border-b last:border-0">
                                        <td className="py-2 pr-4 font-mono text-xs text-muted-foreground">{row.id}</td>
                                        <td className="py-2 pr-4">{row.date}</td>
                                        <td className="py-2 pr-4">{(row.amountCents / 100).toFixed(2)}</td>
                                        <td className="py-2 pr-4">{row.currency}</td>
                                        <td className="py-2 pr-4 text-center">{row.tokens}</td>
                                        <td className="py-2">
                                            <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700">
                                                {row.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </CardContent>
                </Card>
            )}
        </section>
    )
}
