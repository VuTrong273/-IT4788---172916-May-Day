import { router } from 'expo-router';

import { isExpiredAuthSession } from './auth-api';
import { clearSession } from './session';

export async function redirectIfSessionExpired(error: unknown): Promise<boolean> {
  if (!isExpiredAuthSession(error)) return false;
  await clearSession();
  router.replace({ pathname: '/login', params: { session_expired: '1' } });
  return true;
}
