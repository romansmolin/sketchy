import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'

type CreditPurchaseFormProps = {
    presets: readonly number[]
    selectedPreset: number | null
    customAmount: string
    customCredits: number | null
    customError: string | null
    selectedCredits: number | null
    checkoutUrl: string | null
    isSubmitting: boolean
    onSelectPreset: (credits: number) => void
    onCustomAmountChange: (value: string) => void
    onPurchase: () => void
    onCloseCheckout: () => void
}

const EURO_PER_CREDIT = 0.02

const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'EUR',
        maximumFractionDigits: 2,
    }).format(value)
}

export const CreditPurchaseForm = ({
    presets,
    selectedPreset,
    customAmount,
    customCredits,
    customError,
    selectedCredits,
    checkoutUrl,
    isSubmitting,
    onSelectPreset,
    onCustomAmountChange,
    onPurchase,
    onCloseCheckout,
}: CreditPurchaseFormProps) => {
    const estimatedAmount = selectedCredits ? selectedCredits * EURO_PER_CREDIT : null

    return (
        <div className="space-y-6">
            <div className="space-y-3">
                <p className="text-sm font-semibold text-slate-800">Choose a credits pack</p>
                <div className="grid gap-3 sm:grid-cols-3">
                    {presets.map((credits) => {
                        const isActive = selectedPreset === credits
                        return (
                            <button
                                key={credits}
                                type="button"
                                onClick={() => onSelectPreset(credits)}
                                className={`rounded-2xl border px-4 py-3 text-left transition ${
                                    isActive
                                        ? 'border-slate-900 bg-slate-900 text-white'
                                        : 'border-slate-200 bg-white text-slate-900 hover:border-slate-400'
                                }`}
                            >
                                <p className="text-xs uppercase tracking-[0.2em] opacity-70">
                                    Credits
                                </p>
                                <p className="mt-2 text-2xl font-semibold">{credits}</p>
                                <p className="mt-1 text-xs opacity-70">
                                    {formatCurrency(credits * EURO_PER_CREDIT)}
                                </p>
                            </button>
                        )
                    })}
                </div>
            </div>

            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-slate-800">Custom amount</p>
                    <span className="text-xs text-slate-500">€0.02 per credit</span>
                </div>
                <Input
                    type="number"
                    inputMode="decimal"
                    step="0.02"
                    min="0"
                    placeholder="Enter amount in EUR"
                    value={customAmount}
                    onChange={(event) => onCustomAmountChange(event.target.value)}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                        {customCredits ? `${customCredits} credits` : 'Enter an amount to see credits'}
                    </span>
                    {customError && <span className="text-rose-500">{customError}</span>}
                </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Summary</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-sm text-slate-600">Credits</p>
                        <p className="text-xl font-semibold text-slate-900">
                            {selectedCredits ?? 0}
                        </p>
                    </div>
                    <div>
                        <p className="text-sm text-slate-600">Amount</p>
                        <p className="text-xl font-semibold text-slate-900">
                            {estimatedAmount ? formatCurrency(estimatedAmount) : '—'}
                        </p>
                    </div>
                    <Button
                        type="button"
                        onClick={onPurchase}
                        disabled={!selectedCredits || Boolean(customError) || isSubmitting}
                        className="min-w-[160px]"
                    >
                        {isSubmitting ? 'Starting checkout...' : 'Buy credits'}
                    </Button>
                </div>
            </div>

            {checkoutUrl && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
                    <div className="relative h-[80vh] w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-xl">
                        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                            <div>
                                <p className="text-sm font-semibold text-slate-900">
                                    Secure checkout
                                </p>
                                <p className="text-xs text-slate-500">
                                    Complete payment to add credits
                                </p>
                            </div>
                            <Button variant="outline" size="sm" onClick={onCloseCheckout}>
                                Close
                            </Button>
                        </div>
                        <iframe
                            title="Secure Processor checkout"
                            src={checkoutUrl}
                            className="h-full w-full"
                        />
                    </div>
                </div>
            )}
        </div>
    )
}
