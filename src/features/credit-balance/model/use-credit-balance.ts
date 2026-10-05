import { useCallback, useEffect, useState } from 'react'
import { getCreditBalance } from '../api/client/services/credit.service'

export function useCreditBalance() {
    const [balance, setBalance] = useState(0)
    /** False until the first successful load (`balance` is 0 before that, not a real value). */
    const [isLoaded, setIsLoaded] = useState(false)

    const refreshBalance = useCallback(async () => {
        try {
            const { balance: nextBalance } = await getCreditBalance()
            setBalance(nextBalance)
            setIsLoaded(true)
        } catch (error) {
            console.error('Failed to load credit balance:', error)
        }
    }, [])

    useEffect(() => {
        void refreshBalance()
    }, [refreshBalance])

    return {
        balance,
        isLoaded,
        refreshBalance,
    }
}
