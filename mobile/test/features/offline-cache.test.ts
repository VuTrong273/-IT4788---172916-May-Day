import { ApiRequestError } from '@/api/client';
import { cachedRead, clearOfflineCache } from '@/features/offline/cache';
import type { Session } from '@/features/auth/session.shared';

const mockValues = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => mockValues.get(key) ?? null,
    setItem: async (key: string, value: string) => { mockValues.set(key, value); },
    getAllKeys: async () => [...mockValues.keys()],
    removeItem: async (key: string) => { mockValues.delete(key); },
  },
}));

const session = { user: { user_id: 7 } } as Session;
const offline = new ApiRequestError({ kind: 'network', operation: 'GET /medical_records/all', message: 'Offline' });

beforeEach(() => mockValues.clear());

test('returns previously loaded data for the same user when offline', async () => {
  await expect(cachedRead(session, 'records', async () => [{ id: 1 }])).resolves.toEqual([{ id: 1 }]);
  await expect(cachedRead(session, 'records', async () => { throw offline; })).resolves.toEqual([{ id: 1 }]);
  await expect(cachedRead({ user: { user_id: 8 } } as Session, 'records', async () => { throw offline; })).rejects.toBe(offline);
});

test('does not replace authorization failures with cached data and clears data on logout', async () => {
  await cachedRead(session, 'records', async () => [{ id: 1 }]);
  const forbidden = new ApiRequestError({ kind: 'http', status: 403, operation: 'GET /medical_records/all', message: 'Forbidden' });
  await expect(cachedRead(session, 'records', async () => { throw forbidden; })).rejects.toBe(forbidden);
  await clearOfflineCache(7);
  await expect(cachedRead(session, 'records', async () => { throw offline; })).rejects.toBe(offline);
});
