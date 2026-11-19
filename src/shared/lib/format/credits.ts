/** Credit amounts as shown in the UI (thousands grouped). */
export function formatCredits(value: number): string {
    return value.toLocaleString('en-US', { maximumFractionDigits: 20 })
}
