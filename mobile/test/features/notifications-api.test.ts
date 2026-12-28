import { apiClient, setApiBaseUrl } from '@/api/client';
import { publishAccess } from '@/features/auth/access-events';
import type { Session } from '@/features/auth/session';
import { notificationsApi } from '@/features/notifications/notifications-api';

jest.mock('@/api/server-address', () => ({ readServerAddress: jest.fn(() => null), writeServerAddress: jest.fn() }));

const session = {
  token: 'notification-token',
  user: { user_id: 7, role_id: 3, full_name: 'Bệnh nhân', phone: '0900000001' },
  access: { user_id: 7, role_id: 3, base_role: 'patient', endpoints: [], routes: [] },
} as unknown as Session;

describe('notifications API', () => {
  beforeEach(() => {
    setApiBaseUrl('http://api.example.test');
    publishAccess(session);
  });
  afterEach(() => jest.restoreAllMocks());

  test('is not blocked by the RBAC snapshot, which never lists self-access routes', async () => {
    const request = jest.spyOn(apiClient, 'request').mockResolvedValue({ data: { code: '1000', message: 'OK', data: [], unread_count: 0 } });
    await expect(notificationsApi.list(session)).resolves.toMatchObject({ unread_count: 0 });
    await notificationsApi.read(session, 'record:1:completed');
    await notificationsApi.readAll(session);
    expect(request.mock.calls.map(([config]) => config.url)).toEqual([
      '/notifications', '/notifications/record%3A1%3Acompleted/read', '/notifications/read-all',
    ]);
  });
});
