'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { Label } from '@/shared/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { DEMO_PACK_PRICES_EUR, PURCHASE_PACK_CREDITS, demoPriceCents, type DemoCurrency } from '../model/demo-pricing'
import { purchaseCredits } from '../api/client/services/credit-purchase.service'
import { toast } from 'sonner'
import axios from 'axios'

type DemoTransaction = {
    id: string
    credits: number
    currency: DemoCurrency
    amountCents: number
    rate: number | null
    fixedPrice: boolean
}

export function DemoPurchase({ live = false, onCheckoutReady }: { live?: boolean; onCheckoutReady?: () => void }) {
    const [currency, setCurrency] = useState<DemoCurrency>('GBP')
    const [input, setInput] = useState(String(PURCHASE_PACK_CREDITS[0]))
    const [rate, setRate] = useState<number | null>(null)
    const [rateDate, setRateDate] = useState<string | null>(null)
    const [rateError, setRateError] = useState(false)
    const [transactions, setTransactions] = useState<DemoTransaction[]>([])
    const [consentOpen, setConsentOpen] = useState(false)
    const [consentChecked, setConsentChecked] = useState(false)
    const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null)
    const [isSubmitting, setIsSubmitting] = useState(false)

    useEffect(() => {
        const controller = new AbortController()
        fetch('https://api.frankfurter.dev/v1/latest?base=GBP&symbols=EUR', { signal: controller.signal })
            .then(async (response) => {
                if (!response.ok) throw new Error('Exchange rate unavailable')
                const data: unknown = await response.json()
                if (typeof data !== 'object' || data === null || !('rates' in data) ||
                    typeof data.rates !== 'object' || data.rates === null || !('EUR' in data.rates) ||
                    typeof data.rates.EUR !== 'number' || !Number.isFinite(data.rates.EUR) || data.rates.EUR <= 0 ||
                    !('date' in data) || typeof data.date !== 'string') {
                    throw new Error('Invalid exchange rate')
                }
                setRate(data.rates.EUR)
                setRateDate(data.date)
            })
            .catch(() => { if (!controller.signal.aborted) setRateError(true) })
        return () => controller.abort()
    }, [])

    const credits = Number(input)
    const amountCents = demoPriceCents(credits, currency, rate)
    const fixedPrice = currency === 'EUR' && Object.hasOwn(DEMO_PACK_PRICES_EUR, credits)
    const format = (amount: number, unit: DemoCurrency) =>
        new Intl.NumberFormat('en-GB', { style: 'currency', currency: unit }).format(amount / 100)

    const simulate = () => {
        if (amountCents === null) return
        setTransactions((previous) => [{
            id: crypto.randomUUID(), credits, currency, amountCents,
            rate: currency === 'EUR' && !fixedPrice ? rate : null,
            fixedPrice,
        }, ...previous])
    }

    const startCheckout = async () => {
        if (amountCents === null || !consentChecked || isSubmitting) return
        setIsSubmitting(true)
        try {
            const response = await purchaseCredits(credits, currency, amountCents)
            if (!response.redirectUrl) throw new Error('Checkout URL is missing')
            setCheckoutUrl(response.redirectUrl)
            setConsentOpen(false)
            setConsentChecked(false)
            onCheckoutReady?.()
        } catch (error) {
            const message = axios.isAxiosError(error)
                ? error.response?.data?.error?.message || 'Failed to start checkout'
                : error instanceof Error ? error.message : 'Failed to start checkout'
            toast.error(message)
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <Card aria-label={live ? 'Buy credits' : 'Demo purchase'} className="rounded-2xl border-slate-200 bg-white shadow-sm">
            <CardHeader>
                <CardTitle className="text-xl text-slate-900">{live ? 'Buy credits' : 'Demo purchase'}</CardTitle>
                <CardDescription>{live ? 'Pick a pack or enter a custom amount.' : 'Simulated payments only. No money is charged and no credits are added.'}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="space-y-3">
                    <p className="text-sm font-semibold text-slate-800">Currency</p>
                    <Tabs value={currency} onValueChange={(value) => setCurrency(value as DemoCurrency)}>
                        <TabsList aria-label={live ? 'Purchase currency' : 'Demo purchase currency'}>
                            <TabsTrigger value="GBP">GBP</TabsTrigger>
                            <TabsTrigger value="EUR">EUR</TabsTrigger>
                        </TabsList>
                    </Tabs>
                </div>

                <div className="space-y-3">
                    <p className="text-sm font-semibold text-slate-800">Choose a credits pack</p>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {PURCHASE_PACK_CREDITS.map((packCredits) => {
                            const pack = String(packCredits)
                            const packPrice = demoPriceCents(packCredits, currency, rate)
                            const isActive = input === pack
                            return (
                                <Button
                                    key={pack}
                                    type="button"
                                    variant="outline"
                                    aria-pressed={isActive}
                                    onClick={() => setInput(pack)}
                                    className={`h-auto items-start rounded-2xl border px-4 py-3 text-left transition ${
                                        isActive
                                            ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800 hover:text-white'
                                            : 'border-slate-200 bg-white text-slate-900 hover:border-slate-400'
                                    }`}
                                >
                                    <span className="flex w-full flex-col items-start">
                                        <span className="text-xs uppercase tracking-[0.2em] opacity-70">Pack</span>
                                        <span className="mt-2 text-2xl font-semibold">{packPrice === null ? '—' : format(packPrice, currency)}</span>
                                        <span className="mt-1 text-xs opacity-70">{packCredits.toLocaleString()} credits</span>
                                    </span>
                                </Button>
                            )
                        })}
                    </div>
                </div>

                <div className="space-y-3">
                    <Label htmlFor="demo-credits" className="font-semibold text-slate-800">Custom credits</Label>
                    <Input id="demo-credits" type="number" min="0" step="any" placeholder="Enter credits" value={input} onChange={(event) => setInput(event.target.value)} />
                    <p className="text-xs text-slate-500" aria-live="polite">
                        {amountCents === null
                            ? 'Enter a valid credit amount and wait for the exchange rate.'
                            : fixedPrice ? 'Fixed package price' : 'Base price: £0.01 per credit'}
                    </p>
                    {currency === 'EUR' && !fixedPrice && (rate ? (
                        <p className="text-xs text-slate-500">1 GBP = {rate} EUR · rate dated {rateDate}</p>
                    ) : rateError ? <p className="text-xs text-rose-600">Exchange rate unavailable. Please reload to retry.</p> : null)}
                </div>

                <Card className="gap-0 rounded-2xl border-slate-200 py-0 shadow-none">
                    <CardContent className="p-4">
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{live ? 'Summary' : 'Demo summary'}</p>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <p className="text-sm text-slate-600">Credits</p>
                                <p className="text-xl font-semibold text-slate-900">{Number.isFinite(credits) && credits > 0 ? credits.toLocaleString('en-US', { maximumFractionDigits: 20 }) : '—'}</p>
                            </div>
                            <div>
                                <p className="text-sm text-slate-600">Amount</p>
                                <p className="text-xl font-semibold text-slate-900">{amountCents === null ? '—' : format(amountCents, currency)}</p>
                            </div>
                            <Button type="button" disabled={amountCents === null} onClick={live ? () => setConsentOpen(true) : simulate} className="min-w-[160px]">{live ? 'Buy credits' : 'Simulate payment'}</Button>
                        </div>
                    </CardContent>
                </Card>

                {transactions.length > 0 && (
                    <div className="space-y-3">
                        <p className="text-sm font-semibold text-slate-800">Demo transactions</p>
                        {transactions.map((transaction) => (
                            <Card key={transaction.id} className="gap-0 rounded-2xl border-slate-200 py-0 shadow-sm">
                                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">Demo · Simulated payment</p>
                                        <p className="mt-1 text-xs text-slate-500">
                                            {transaction.fixedPrice ? 'Fixed package price' : transaction.rate ? `1 GBP = ${transaction.rate} EUR` : 'Base price in GBP'}
                                        </p>
                                    </div>
                                    <div className="text-right text-sm font-semibold text-slate-900">
                                        <p>{format(transaction.amountCents, transaction.currency)}</p>
                                        <p className="mt-1 text-xs font-normal text-slate-500">{transaction.credits.toLocaleString('en-US', { maximumFractionDigits: 20 })} credits</p>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                        <p className="text-xs text-slate-500">Demo transactions are kept only until this page is reloaded.</p>
                    </div>
                )}
                {consentOpen && (
                    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-label="Confirm consent">
                        <Card className="w-full max-w-lg bg-white">
                            <CardHeader><CardTitle>Confirm consent</CardTitle><CardDescription>Please confirm you agree before proceeding to checkout.</CardDescription></CardHeader>
                            <CardContent className="space-y-5">
                                <label className="flex items-start gap-2 text-sm text-slate-600">
                                    <input type="checkbox" checked={consentChecked} onChange={(event) => setConsentChecked(event.target.checked)} />
                                    <span>I agree to the <a className="underline" href="/terms-of-service" target="_blank" rel="noreferrer">Terms of Service</a>, <a className="underline" href="/privacy-policy" target="_blank" rel="noreferrer">Privacy Policy</a>, and <a className="underline" href="/return-policy" target="_blank" rel="noreferrer">Return Policy</a>.</span>
                                </label>
                                <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => { setConsentOpen(false); setConsentChecked(false) }}>Cancel</Button><Button disabled={!consentChecked || isSubmitting} onClick={startCheckout}>{isSubmitting ? 'Starting checkout...' : 'Continue to checkout'}</Button></div>
                            </CardContent>
                        </Card>
                    </div>
                )}
                {checkoutUrl && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
                        <Card className="h-[80vh] w-full max-w-3xl gap-0 overflow-hidden bg-white py-0">
                            <CardHeader className="flex flex-row items-center justify-between border-b py-4"><div><CardTitle>Secure checkout</CardTitle><CardDescription>Complete payment to add credits</CardDescription></div><Button variant="outline" onClick={() => setCheckoutUrl(null)}>Close</Button></CardHeader>
                            <iframe title="Secure Processor checkout" src={checkoutUrl} className="h-full w-full" />
                        </Card>
                    </div>
                )}
            </CardContent>
        </Card>
    )
}
