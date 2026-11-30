import Storage from 'expo-sqlite/kv-store';

import { ApiRequestError } from '@/api/client';
import type { Session } from '@/features/auth/session.shared';
import { reportOfflineCache } from './status';

const PREFIX = 'mayday.offline.v1.';

export async function cachedRead<T>(session: Session, key: string, load: () => Promise<T>): Promise<T> {
  const storageKey = `${PREFIX}${session.user.user_id}.${key}`;
  try {
    const result = await load();
    await Storage.setItem(storageKey, JSON.stringify(result)).catch(() => undefined);
    reportOfflineCache(false);
    return result;
  } catch (error) {
    if (!(error instanceof ApiRequestError) || !['network', 'timeout'].includes(error.kind)) throw error;
    const saved = await Storage.getItem(storageKey).catch(() => null);
    if (!saved) throw error;
    try { const result = JSON.parse(saved) as T; reportOfflineCache(true); return result; } catch { throw error; }
  }
}

export async function clearOfflineCache(userId: number): Promise<void> {
  const keys = await Storage.getAllKeys();
  await Promise.all(keys.filter((key) => key.startsWith(`${PREFIX}${userId}.`)).map((key) => Storage.removeItem(key)));
  reportOfflineCache(false);
}
