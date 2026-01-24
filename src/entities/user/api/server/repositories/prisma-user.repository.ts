import { injectable } from 'inversify';
import { prisma } from '@/shared/lib/database/prisma';
import { IUserRepository } from '../interfaces/user-repository.interface';
import { User, CreateUserInput, UpdateUserInput } from '../../../model/types';

/**
 * Prisma implementation of the user repository
 */
@injectable()
export class PrismaUserRepository implements IUserRepository {
  async findById(id: string): Promise<User | null> {
    const user = await prisma.user.findUnique({
      where: { id },
    });

    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    return user;
  }

  async findByGoogleId(googleId: string): Promise<User | null> {
    const user = await prisma.user.findUnique({
      where: { googleId },
    });

    return user;
  }

  async create(input: CreateUserInput): Promise<User> {
    const user = await prisma.user.create({
      data: {
        email: input.email,
        passwordHash: input.passwordHash,
        name: input.name,
        googleId: input.googleId,
      },
    });

    return user;
  }

  async update(id: string, input: UpdateUserInput): Promise<User> {
    const user = await prisma.user.update({
      where: { id },
      data: input,
    });

    return user;
  }

  async delete(id: string): Promise<void> {
    await prisma.user.delete({
      where: { id },
    });
  }
}
