'use client'

import { useState, type FormEvent } from 'react'
import axios from 'axios'
import { toast } from 'sonner'
import { GenericCard } from '@/shared/components'
import { getGenerationStyle } from '@/shared/config/generation-styles'
import { formatCredits } from '@/shared/lib/format/credits'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import {
    generateReceipt,
    generateUserReport,
    getUserActivity,
    type AdminPurchase,
    type GeneratedFile,
    type UserActivity,
} from '../api/client/services/admin.service'

const getErrorMessage = (error: unknown) =>
    (axios.isAxiosError(error) && error.response?.data?.error?.message) || 'Something went wrong'

const formatDateTime = (value: string) => new Date(value).toLocaleString()

const formatMoney = ({ amountCents, currency }: AdminPurchase) =>
    new Intl.NumberFormat('en-IE', { style: 'currency', currency }).format(amountCents / 100)

const downloadFile = (file: GeneratedFile, name: string) => {
    const link = document.createElement('a')
    link.href = `data:${file.contentType};base64,${file.base64}`
    link.download = `${name}${file.contentType.includes('pdf') ? '.pdf' : ''}`
    link.click()
}

export const AdminDashboard = () => {
    const [email, setEmail] = useState('')
    const [activity, setActivity] = useState<UserActivity | null>(null)
    const [isSearching, setIsSearching] = useState(false)
    const [pendingAction, setPendingAction] = useState<string | null>(null)

    const handleSearch = async (event: FormEvent) => {
        event.preventDefault()
        setIsSearching(true)
        setActivity(null)
        try {
            setActivity(await getUserActivity(email))
        } catch (error) {
            toast.error(getErrorMessage(error))
        } finally {
            setIsSearching(false)
        }
    }

    const runAction = async (key: string, action: () => Promise<void>) => {
        setPendingAction(key)
        try {
            await action()
        } catch (error) {
            toast.error(getErrorMessage(error))
        } finally {
            setPendingAction(null)
        }
    }

    const handleGenerateReceipt = (paymentTokenId: string, format: 'api' | 'pdf') =>
        runAction(`${format}:${paymentTokenId}`, async () => {
            const receipt = await generateReceipt(paymentTokenId, format)
            if (receipt.file) downloadFile(receipt.file, `receipt-${receipt.receiptId}`)
            toast.success(`Receipt ${receipt.receiptId} generated`)
        })

    const handleGenerateReport = (userEmail: string) =>
        runAction('report', async () => {
            downloadFile(await generateUserReport(userEmail), `report-${userEmail}`)
            toast.success('Report generated')
        })

    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-semibold">Admin</h1>

            <form onSubmit={handleSearch} className="flex max-w-xl items-end gap-3">
                <div className="flex-1 space-y-2">
                    <Label htmlFor="admin-user-email">User email</Label>
                    <Input
                        id="admin-user-email"
                        data-testid="admin-user-email"
                        type="email"
                        required
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                    />
                </div>
                <Button type="submit" data-testid="admin-search" disabled={isSearching}>
                    {isSearching ? 'Searching…' : 'Search'}
                </Button>
            </form>

            {activity && (
                <>
                    <GenericCard
                        cardTitle={activity.user.name}
                        cardDescripiton={activity.user.email}
                        cardContent={
                            <p className="text-sm" data-testid="admin-user-balance">
                                Balance: {formatCredits(activity.user.balance)} credits · Joined{' '}
                                {formatDateTime(activity.user.createdAt)}
                            </p>
                        }
                        cardFooter={
                            <Button
                                variant="outline"
                                size="sm"
                                data-testid="admin-generate-report"
                                disabled={pendingAction !== null}
                                onClick={() => handleGenerateReport(activity.user.email)}
                            >
                                {pendingAction === 'report' ? 'Generating…' : 'Generate report'}
                            </Button>
                        }
                    />

                    <GenericCard
                        cardTitle="Generation history"
                        cardDescripiton="Same-style generations made close together are shown as one batch."
                        cardContent={
                            activity.batches.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No generations yet</p>
                            ) : (
                                <ul className="divide-y">
                                    {activity.batches.map((batch) => (
                                        <li
                                            key={batch.id}
                                            data-testid="admin-batch"
                                            className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                                        >
                                            <div>
                                                <p className="font-medium">
                                                    {batch.count} ×{' '}
                                                    {getGenerationStyle(batch.style)?.label ?? batch.style}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {formatDateTime(batch.startedAt)} –{' '}
                                                    {formatDateTime(batch.endedAt)}
                                                </p>
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                {batch.completed} completed · {batch.failed} failed ·{' '}
                                                {formatCredits(batch.credits)} credits
                                            </p>
                                        </li>
                                    ))}
                                </ul>
                            )
                        }
                    />

                    <GenericCard
                        cardTitle="Purchases"
                        cardContent={
                            activity.purchases.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No purchases yet</p>
                            ) : (
                                <ul className="divide-y">
                                    {activity.purchases.map((purchase) => (
                                        <li
                                            key={purchase.id}
                                            data-testid="admin-purchase"
                                            className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                                        >
                                            <div>
                                                <p className="font-medium">
                                                    {formatMoney(purchase)} ·{' '}
                                                    {formatCredits(purchase.credits ?? 0)} credits
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {purchase.status.toLowerCase()} ·{' '}
                                                    {formatDateTime(purchase.createdAt)}
                                                </p>
                                            </div>
                                            {purchase.status === 'SUCCESSFUL' && (
                                                <div className="flex gap-2">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        data-testid="admin-generate-receipt"
                                                        disabled={pendingAction !== null}
                                                        onClick={() => handleGenerateReceipt(purchase.id, 'api')}
                                                    >
                                                        {pendingAction === `api:${purchase.id}`
                                                            ? 'Generating…'
                                                            : 'Generate receipt'}
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        data-testid="admin-receipt-pdf"
                                                        disabled={pendingAction !== null}
                                                        onClick={() => handleGenerateReceipt(purchase.id, 'pdf')}
                                                    >
                                                        {pendingAction === `pdf:${purchase.id}`
                                                            ? 'Generating…'
                                                            : 'Receipt PDF'}
                                                    </Button>
                                                </div>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )
                        }
                    />
                </>
            )}
        </div>
    )
}
