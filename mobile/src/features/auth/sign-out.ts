import { authApi } from './auth-api';
import { clearSession, type Session } from './session';
import { clearOfflineCache } from '@/features/offline/cache';
import { disableUas7Reminder } from '@/features/uas7/daily-reminder';

export async function clearAuthenticatedSession(session: Session): Promise<boolean> {
  // Local sign-out must succeed even when the server cannot be reached.
  await clearSession();
  await clearOfflineCache(session.user.user_id).catch(() => undefined);
  await disableUas7Reminder(session.user.user_id, session.token).catch(() => undefined);
  let serverConfirmed = true;
  try {
    await authApi.logout(session.token);
  } catch {
    serverConfirmed = false;
  }
  return serverConfirmed;
}
