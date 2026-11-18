'use client'

import { useEffect, useRef } from 'react'
import { useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { GenericCard } from '@/shared/components'
import { WalletSummary, WalletTransactions, useWallet } from '@/features/credit-wallet'
import { DemoPurchase } from '@/features/credit-purchase/ui/demo-purchase'

const demoPurchaseEnabled = process.env.NEXT_PUBLIC_DEMO_PURCHASE_ENABLED === 'true'

export const WalletPage = () => {
    const searchParams = useSearchParams()
    const notifiedRef = useRef(false)

    const { wallet, isLoading, refreshWallet } = useWallet()

    useEffect(() => {
        if (notifiedRef.current) return
        const status = searchParams.get('status')
        if (!status) return

        notifiedRef.current = true

        if (status === 'successful') {
            toast.success('Payment successful. Credits will be added shortly.')
            void refreshWallet()
            return
        }

        if (status === 'pending') {
            toast('Payment is pending. We will update your balance soon.')
            void refreshWallet()
            return
        }

        toast.error('Payment failed or was declined.')
        void refreshWallet()
    }, [searchParams, refreshWallet])

    const scrollToPurchaseCard = () => {
        document
            .getElementById('buy-credits-card')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }

    return (
        <div className="min-h-screen bg-background">
            <div className="mx-auto w-full max-w-6xl space-y-8 px-4 pb-16 pt-10">
                <header className="space-y-2">
                    <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Wallet</p>
                    <h1 className="text-3xl font-semibold text-slate-900">
                        Manage your credits
                    </h1>
                    <p className="text-sm text-slate-600">
                        Buy credits to keep generating. Transactions update after secure checkout.
                    </p>
                </header>

                <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
                    <div id="buy-credits-card">
                        {demoPurchaseEnabled ? (
                            <DemoPurchase />
                        ) : (
                            <DemoPurchase live onCheckoutReady={refreshWallet} />
                        )}
                    </div>

                    <GenericCard
                        cardTitle="Wallet summary"
                        cardDescripiton="Overview of your credits."
                        cardContent={
                            wallet ? (
                                <WalletSummary
                                    summary={wallet.wallet}
                                    onBuyCredits={scrollToPurchaseCard}
                                />
                            ) : (
                                <div className="grid gap-3">
                                    <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
                                    <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
                                </div>
                            )
                        }
                    />
                </div>

                <GenericCard
                    cardTitle="Transactions"
                    cardDescripiton="Latest credit activity and payment status."
                    cardContent={
                        <WalletTransactions
                            transactions={wallet?.transactions ?? []}
                            isLoading={isLoading}
                        />
                    }
                />
            </div>
        </div>
    )
}
