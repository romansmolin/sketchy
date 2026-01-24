/**
 * User domain types
 */

export interface User {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  googleId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUserInput {
  email: string;
  passwordHash?: string;
  name: string;
  googleId?: string;
}

export interface UpdateUserInput {
  name?: string;
  emailVerified?: boolean;
}
