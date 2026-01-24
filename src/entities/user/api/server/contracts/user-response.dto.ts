import { User } from '../../../model/types';

/**
 * User response DTO
 * Used to serialize user data for API responses
 */
export interface UserResponseDto {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  createdAt: string;
}

/**
 * Convert domain User to UserResponseDto
 */
export function toUserResponseDto(user: User): UserResponseDto {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt.toISOString(),
  };
}
