import './reflect-metadata.server';
import { Container } from 'inversify';
import { DI_TOKENS } from './tokens';
import { IUserRepository } from '@/entities/user/api/server/interfaces/user-repository.interface';
import { PrismaUserRepository } from '@/entities/user/api/server/repositories/prisma-user.repository';
import { GetCurrentUserUseCase } from '@/entities/user/api/server/use-cases/get-current-user.usecase';
import { GetCurrentUserController } from '@/entities/user/api/server/controller/get-current-user.controller';

/**
 * IoC container for server-side dependency injection
 * This container is used to bind and resolve dependencies
 */
export const container = new Container({
  defaultScope: 'Singleton',
});

/**
 * Initialize container with bindings
 */
export function initializeContainer(): void {
  // User entity bindings
  container.bind<IUserRepository>(DI_TOKENS.UserRepository).to(PrismaUserRepository);
  container.bind<GetCurrentUserUseCase>(DI_TOKENS.GetCurrentUserUseCase).to(GetCurrentUserUseCase);
  container.bind(GetCurrentUserController).toSelf();
}

// Initialize container on module load
initializeContainer();
