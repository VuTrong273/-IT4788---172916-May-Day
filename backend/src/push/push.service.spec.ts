import { describe, expect, it, vi } from 'vitest';
import type { DatabaseService } from '../common/database.service.js';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard.js';
import { PushService } from './push.service.js';

const actor = { userId: 7 } as AuthenticatedUser;

function serviceFor(role = 'patient') {
  const query = vi.fn(async (sql: string) => sql.startsWith('SELECT base_role') ? { rows: [{ role }] } : { rows: [] });
  const transaction = vi.fn(async (work: (tx: { query: typeof query }) => Promise<unknown>) => work({ query }));
  return { service: new PushService({ transaction } as unknown as DatabaseService), query };
}

describe('UAS7 push registration', () => {
  it('rejects invalid tokens and timezone offsets', async () => {
    const { service, query } = serviceFor();
    await expect(service.register(actor, { expo_token: 'not-a-token', timezone_offset_minutes: 420 })).rejects.toMatchObject({ status: 400 });
    await expect(service.register(actor, { expo_token: 'ExpoPushToken[abc123]', timezone_offset_minutes: 1000 })).rejects.toMatchObject({ status: 400 });
    expect(query).not.toHaveBeenCalled();
  });

  it('registers only patient accounts', async () => {
    const doctor = serviceFor('doctor');
    await expect(doctor.service.register(actor, { expo_token: 'ExpoPushToken[abc123]', timezone_offset_minutes: 420 })).rejects.toMatchObject({ status: 403 });
    const patient = serviceFor();
    await expect(patient.service.register(actor, { expo_token: 'ExpoPushToken[abc123]', timezone_offset_minutes: 420 })).resolves.toMatchObject({ code: '1000' });
    expect(patient.query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO uas7_push_subscriptions'), ['ExpoPushToken[abc123]', 7, 420]);
  });
});
