/** Download name for a canvas PNG: slug of its name (`canvas` when empty), `-hd` for HD. */
export function canvasFileName(name: string | null | undefined, variant?: 'hd'): string {
    const slug = (name ?? '')
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
    return `${slug || 'canvas'}${variant === 'hd' ? '-hd' : ''}.png`
}
