import { clearAuthenticatedSession } from '@/features/auth/sign-out';
import type { Session } from '@/features/auth/session.shared';

const mockEvents: string[] = [];
jest.mock('@/features/auth/session', () => ({ clearSession: async () => { mockEvents.push('local'); } }));
jest.mock('@/features/auth/auth-api', () => ({ authApi: { logout: async () => { mockEvents.push('server'); throw new Error('Offline'); } } }));
jest.mock('@/features/offline/cache', () => ({ clearOfflineCache: async () => { mockEvents.push('cache'); } }));
jest.mock('@/features/uas7/daily-reminder', () => ({ disableUas7Reminder: async () => { mockEvents.push('reminder'); } }));

test('clears local data before attempting server logout while offline', async () => {
  mockEvents.length = 0;
  const confirmed = await clearAuthenticatedSession({ token: 'token', user: { user_id: 7 } } as Session);
  expect(confirmed).toBe(false);
  expect(mockEvents).toEqual(['local', 'cache', 'reminder', 'server']);
});
