import { injectable } from 'inversify'
import type {
    BackgroundRemovalImage,
    IBackgroundRemovalProvider,
} from '../interfaces/background-removal-provider.interface'

/**
 * Default binding until a background-removal provider is approved and
 * integrated. Reports itself unavailable so the feature fails closed (503,
 * nothing charged).
 */
@injectable()
export class UnconfiguredBackgroundRemovalProvider implements IBackgroundRemovalProvider {
    isAvailable(): boolean {
        return false
    }

    async removeBackground(_input: BackgroundRemovalImage): Promise<BackgroundRemovalImage> {
        throw new Error('No background removal provider is configured')
    }
}
