import { apiClient } from '@/shared/api/client/axios.config';

/**
 * Logout service
 * Signs out the current user
 */
export async function logout(): Promise<void> {
  await apiClient.post('/api/auth/sign-out');
}
