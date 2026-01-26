import './reflect-metadata.server'
import { Container } from 'inversify'
import { DI_TOKENS } from './tokens'
import {
    IUserRepository,
    GetCurrentUserController,
    GetCurrentUserUseCase,
    PrismaUserRepository,
} from '@/entities/user'
import { IGenerationRepository } from '@/entities/generation/api/server/interfaces/generation-repository.interface'
import { PrismaGenerationRepository } from '@/entities/generation/api/server/repositories/prisma-generation.repository'
import { ProcessGenerationUseCase } from '@/entities/generation/api/server/use-cases/process-generation.usecase'
import { GetGenerationsUseCase } from '@/entities/generation/api/server/use-cases/get-generations.usecase'
import { ICreditRepository } from '@/entities/credit/api/server/interfaces/credit-repository.interface'
import { PrismaCreditRepository } from '@/entities/credit/api/server/repositories/prisma-credit.repository'
import { GetBalanceUseCase } from '@/entities/credit/api/server/use-cases/get-balance.usecase'
import { IGeminiAiService } from '@/shared/lib/ai/gemini/gemini-ai.interface'
import { GaminiAiServie } from '@/shared/lib/ai/gemini/gemini-ai.service'

/**
 * IoC container for server-side dependency injection
 * This container is used to bind and resolve dependencies
 */
export const container = new Container({
    defaultScope: 'Singleton',
})

/**
 * Initialize container with bindings
 */
export function initializeContainer(): void {
    // User entity bindings
    container.bind<IUserRepository>(DI_TOKENS.UserRepository).to(PrismaUserRepository)
    container.bind<GetCurrentUserUseCase>(DI_TOKENS.GetCurrentUserUseCase).to(GetCurrentUserUseCase)
    container.bind(GetCurrentUserController).toSelf()

    // Generation entity bindings
    container.bind<IGenerationRepository>('IGenerationRepository').to(PrismaGenerationRepository)
    container.bind<IGeminiAiService>('IGeminiAiService').to(GaminiAiServie)
    container.bind(ProcessGenerationUseCase).toSelf()
    container.bind(GetGenerationsUseCase).toSelf()

    // Credit entity bindings
    container.bind<ICreditRepository>('ICreditRepository').to(PrismaCreditRepository)
    container.bind(GetBalanceUseCase).toSelf()
}

// Initialize container on module load
initializeContainer()
