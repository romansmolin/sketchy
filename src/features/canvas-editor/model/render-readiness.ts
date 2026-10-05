import type { LoadedImageStatus } from './use-loaded-image'

export class RenderNotReadyError extends Error {
    constructor(message: string) {
        super(message)
        this.name = 'RenderNotReadyError'
    }
}

/**
 * Tracks what the viewport has actually committed to Konva (image load status
 * per element, web fonts applied) so export can wait for a complete frame.
 * Mutable, imperative; lives in a ref of the stage.
 */
export class RenderReadiness {
    private readonly images = new Map<string, LoadedImageStatus>()
    private fontsApplied = false
    private readonly listeners = new Set<() => void>()

    setImageStatus(id: string, status: LoadedImageStatus) {
        this.images.set(id, status)
        this.notify()
    }

    removeImage(id: string) {
        this.images.delete(id)
        this.notify()
    }

    setFontsApplied() {
        this.fontsApplied = true
        this.notify()
    }

    /**
     * Resolves once fonts are applied and every image in `imageIds` has loaded.
     * Rejects when an image failed to load or `timeoutMs` elapses.
     */
    whenReady(imageIds: readonly string[], timeoutMs: number): Promise<void> {
        return new Promise((resolve, reject) => {
            const evaluate = (): 'ready' | 'error' | 'pending' => {
                const statuses = imageIds.map((id) => this.images.get(id) ?? 'loading')
                if (statuses.includes('error')) return 'error'
                if (this.fontsApplied && statuses.every((status) => status === 'loaded')) return 'ready'
                return 'pending'
            }

            const settle = (state: 'ready' | 'error') => {
                if (state === 'ready') resolve()
                else reject(new RenderNotReadyError('An image failed to load.'))
            }

            const initial = evaluate()
            if (initial !== 'pending') {
                settle(initial)
                return
            }

            const cleanup = () => {
                this.listeners.delete(check)
                clearTimeout(timer)
            }
            const check = () => {
                const state = evaluate()
                if (state === 'pending') return
                cleanup()
                settle(state)
            }
            const timer = setTimeout(() => {
                cleanup()
                reject(new RenderNotReadyError('Timed out waiting for images.'))
            }, timeoutMs)
            this.listeners.add(check)
        })
    }

    private notify() {
        for (const listener of [...this.listeners]) listener()
    }
}
