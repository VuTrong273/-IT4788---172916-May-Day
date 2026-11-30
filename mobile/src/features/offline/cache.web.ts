import { ApiRequestError } from '@/api/client';
import type { Session } from '@/features/auth/session.shared';
import { reportOfflineCache } from './status';

const PREFIX = 'mayday.offline.v1.';

export async function cachedRead<T>(session: Session, key: string, load: () => Promise<T>): Promise<T> {
  const storageKey = `${PREFIX}${session.user.user_id}.${key}`;
  try {
    const result = await load();
    try { window.sessionStorage.setItem(storageKey, JSON.stringify(result)); } catch { /* Storage may be unavailable. */ }
    reportOfflineCache(false);
    return result;
  } catch (error) {
    if (!(error instanceof ApiRequestError) || !['network', 'timeout'].includes(error.kind)) throw error;
    let saved: string | null = null;
    try { saved = window.sessionStorage.getItem(storageKey); } catch { /* Storage may be unavailable. */ }
    if (!saved) throw error;
    try { const result = JSON.parse(saved) as T; reportOfflineCache(true); return result; } catch { throw error; }
  }
}

export async function clearOfflineCache(userId: number): Promise<void> {
  const prefix = `${PREFIX}${userId}.`;
  try {
    for (const key of Object.keys(window.sessionStorage)) if (key.startsWith(prefix)) window.sessionStorage.removeItem(key);
  } catch { /* Storage may be unavailable. */ }
  reportOfflineCache(false);
}
