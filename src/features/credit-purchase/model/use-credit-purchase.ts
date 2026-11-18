import { useCallback, useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
    MAX_PURCHASE_CENTS,
    MIN_PURCHASE_CENTS,
    PRESET_CREDITS,
    centsToCredits,
    creditsToEuro,
} from '@/shared/config/credit-pricing.config'
import { purchaseCredits } from '../api/client/services/credit-purchase.service'

const MIN_EURO = MIN_PURCHASE_CENTS / 100
const MAX_EURO = MAX_PURCHASE_CENTS / 100

type UseCreditPurchaseOptions = {
    onCheckoutReady?: () => void
}

export function useCreditPurchase(options: UseCreditPurchaseOptions = {}) {
    const [selectedPreset, setSelectedPreset] = useState<number | null>(PRESET_CREDITS[0])
    const [customAmount, setCustomAmount] = useState<string>('')
    const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null)
    const [isSubmitting, setIsSubmitting] = useState(false)

    const parsedCustomAmount = useMemo(() => {
        if (!customAmount.trim()) return null
        const parsed = Number(customAmount)
        if (!Number.isFinite(parsed)) return null
        return parsed
    }, [customAmount])

    const customAmountCents = useMemo(() => {
        if (parsedCustomAmount === null) return null
        return Math.round(parsedCustomAmount * 100)
    }, [parsedCustomAmount])

    const customCredits = useMemo(() => {
        if (customAmountCents === null) return null
        if (customAmountCents < MIN_PURCHASE_CENTS) return null
        if (customAmountCents > MAX_PURCHASE_CENTS) return null
        return centsToCredits(customAmountCents)
    }, [customAmountCents])

    const customError = useMemo(() => {
        if (!customAmount.trim()) return null
        if (parsedCustomAmount === null || customAmountCents === null)
            return 'Enter a valid amount'
        if (customAmountCents < MIN_PURCHASE_CENTS)
            return `Minimum amount is €${MIN_EURO}`
        if (customAmountCents > MAX_PURCHASE_CENTS)
            return `Maximum amount is €${MAX_EURO}`
        return null
    }, [customAmount, parsedCustomAmount, customAmountCents])

    const selectedCredits = useMemo(() => {
        if (selectedPreset) return selectedPreset
        if (customCredits) return customCredits
        return null
    }, [selectedPreset, customCredits])

    const selectPreset = useCallback((credits: number) => {
        setSelectedPreset(credits)
        setCustomAmount('')
    }, [])

    const updateCustomAmount = useCallback((value: string) => {
        setSelectedPreset(null)
        setCustomAmount(value)
    }, [])

    const startPurchase = useCallback(async () => {
        if (!selectedCredits) {
            toast.error('Select a credits pack or enter a valid amount')
            return
        }

        if (customError) {
            toast.error(customError)
            return
        }

        setIsSubmitting(true)
        try {
            const response = await purchaseCredits(selectedCredits, 'EUR', selectedCredits * 2)
            if (!response.redirectUrl) {
                toast.error('Checkout URL is missing. Please try again.')
                return
            }

            setCheckoutUrl(response.redirectUrl)
            options.onCheckoutReady?.()
        } catch (error: any) {
            const message =
                error?.response?.data?.error?.message || 'Failed to start checkout'
            toast.error(message)
        } finally {
            setIsSubmitting(false)
        }
    }, [selectedCredits, customError, options])

    const closeCheckout = useCallback(() => {
        setCheckoutUrl(null)
    }, [])

    return {
        presets: PRESET_CREDITS,
        minEuro: MIN_EURO,
        maxEuro: MAX_EURO,
        selectedPreset,
        customAmount,
        customCredits,
        customChargeEuro: customCredits ? creditsToEuro(customCredits) : null,
        customError,
        selectedCredits,
        checkoutUrl,
        isSubmitting,
        selectPreset,
        updateCustomAmount,
        startPurchase,
        closeCheckout,
    }
}
