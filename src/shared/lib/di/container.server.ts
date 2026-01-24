import './reflect-metadata.server';
import { Container } from 'inversify';
import { DI_TOKENS } from './tokens';
import {
  IUserRepository,
  GetCurrentUserController,
  GetCurrentUserUseCase,
  PrismaUserRepository
} from '@/entities/user';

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
