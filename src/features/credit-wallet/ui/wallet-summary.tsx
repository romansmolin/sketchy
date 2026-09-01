import type { WalletSummary as WalletSummaryType } from '../api/client/services/wallet.service'
import { creditsToEuro } from '@/shared/config/credit-pricing.config'
import { EDIT_COST_CREDITS } from '@/shared/config/edit-pricing.config'

type WalletSummaryProps = {
    summary: WalletSummaryType
    onBuyCredits?: () => void
}

const numberFormatter = new Intl.NumberFormat('en-US')

const formatNumber = (value: number) => numberFormatter.format(value)

const formatCurrency = (amount: number, currency: string) => {
    try {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency,
            maximumFractionDigits: 2,
        }).format(amount)
    } catch {
        return `${amount.toFixed(2)} ${currency}`
    }
}

const formatEdits = (edits: number) =>
    `≈ ${formatNumber(edits)} ${edits === 1 ? 'edit' : 'edits'}`

export const WalletSummary = ({ summary, onBuyCredits }: WalletSummaryProps) => {
    const isZeroBalance = summary.balance === 0
    const isLowBalance = summary.balance > 0 && summary.balance < EDIT_COST_CREDITS
    const affordableEdits = Math.floor(summary.balance / EDIT_COST_CREDITS)

    return (
        <dl className="grid gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <dt className="text-xs uppercase tracking-[0.2em] text-slate-500">Balance</dt>
                <dd className="mt-3">
                    <span
                        data-testid="wallet-balance"
                        className="block text-4xl font-semibold tabular-nums text-slate-900"
                    >
                        {formatNumber(summary.balance)}
                        <span className="ml-2 text-lg font-medium text-slate-500">credits</span>
                    </span>
                    <span
                        data-testid="wallet-balance-eur"
                        className="mt-1 block text-sm tabular-nums text-slate-500"
                    >
                        {formatCurrency(creditsToEuro(summary.balance), summary.currency)}
                    </span>

                    {isZeroBalance ? (
                        <div className="mt-3 space-y-3">
                            <p className="text-sm text-slate-600">
                                You have no credits yet. Buy a pack to start editing.
                            </p>
                            {onBuyCredits ? (
                                <button
                                    type="button"
                                    data-testid="wallet-buy-credits"
                                    onClick={onBuyCredits}
                                    className="inline-flex items-center rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm font-semibold text-slate-900 shadow-sm transition hover:bg-slate-50"
                                >
                                    Buy credits
                                </button>
                            ) : null}
                        </div>
                    ) : (
                        <span
                            data-testid="wallet-balance-edits"
                            className="mt-2 block text-sm tabular-nums text-slate-600"
                        >
                            {formatEdits(affordableEdits)}
                        </span>
                    )}

                    {isLowBalance ? (
                        <p
                            data-testid="wallet-low-balance"
                            className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800"
                        >
                            Your balance is below the cost of one edit ({formatNumber(EDIT_COST_CREDITS)}{' '}
                            credits). Top up to keep editing.
                        </p>
                    ) : null}
                </dd>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <dt className="text-xs uppercase tracking-[0.2em] text-slate-500">
                        Total purchased
                    </dt>
                    <dd
                        data-testid="wallet-purchased"
                        className="mt-2 text-xl font-semibold tabular-nums text-emerald-700"
                    >
                        +{formatNumber(summary.totalPurchased)}
                    </dd>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <dt className="text-xs uppercase tracking-[0.2em] text-slate-500">Total spent</dt>
                    <dd
                        data-testid="wallet-spent"
                        className="mt-2 text-xl font-semibold tabular-nums text-slate-600"
                    >
                        {'−'}
                        {formatNumber(summary.totalSpent)}
                    </dd>
                </div>
            </div>

            {summary.pendingCredits > 0 ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
                    <dt className="text-xs uppercase tracking-[0.2em] text-amber-700">
                        Pending credits
                    </dt>
                    <dd
                        data-testid="wallet-pending"
                        className="mt-2 text-xl font-semibold tabular-nums text-amber-800"
                    >
                        {formatNumber(summary.pendingCredits)}
                    </dd>
                    <p className="mt-1 text-xs text-amber-700">
                        Awaiting payment confirmation. These credits are added once your payment
                        clears.
                    </p>
                </div>
            ) : null}
        </dl>
    )
}
