import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard.js';
import type { DatabaseService } from '../common/database.service.js';
import { NotificationsService } from './notifications.service.js';

const actor = { userId: 7, roleId: 3 } as AuthenticatedUser;
const events = [
  { event_key: 'record:1:completed', read: false },
  { event_key: 'prescription:2', read: true },
];

function serviceFor(role: string | null = 'patient', rows: unknown[] = events) {
  const query = vi.fn(async (sql: string, _values?: unknown[]) => {
    if (sql.startsWith('SELECT base_role')) return { rows: [{ role }] };
    return { rows: sql.includes('INSERT INTO') ? [] : rows };
  });
  const transaction = vi.fn(async (work: (tx: { query: typeof query }) => Promise<unknown>) => work({ query }));
  const inserts = () => query.mock.calls.filter(([sql]) => sql.includes('INSERT INTO notification_reads'));
  return { service: new NotificationsService({ transaction } as unknown as DatabaseService), query, inserts };
}

describe('notifications', () => {
  it('lists events for the caller with the unread count', async () => {
    const { service, query } = serviceFor();
    await expect(service.list(actor)).resolves.toMatchObject({ code: '1000', data: events, unread_count: 1 });
    expect(query).toHaveBeenLastCalledWith(expect.any(String), [7, 'patient', 3]);
  });

  it('returns nothing for a role without a workflow', async () => {
    const { service, query } = serviceFor(null);
    await expect(service.list(actor)).resolves.toMatchObject({ data: [], unread_count: 0 });
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('marks only a notification visible to the caller', async () => {
    const { service, inserts } = serviceFor();
    await expect(service.markRead(actor, 'record:99:completed')).rejects.toMatchObject({ status: 404 });
    await expect(service.markRead(actor, 'x'.repeat(151))).rejects.toMatchObject({ status: 400 });
    expect(inserts()).toHaveLength(0);
    await expect(service.markRead(actor, 'record:1:completed')).resolves.toMatchObject({ code: '1000' });
    expect(inserts()[0][1]).toEqual([7, 'record:1:completed']);
  });

  it('marks all unread events in one statement and skips the write when none remain', async () => {
    const some = serviceFor();
    await some.service.markAllRead(actor);
    expect(some.inserts()).toHaveLength(1);
    expect(some.inserts()[0][1]).toEqual([7, ['record:1:completed']]);
    const none = serviceFor('patient', [events[1]]);
    await none.service.markAllRead(actor);
    expect(none.inserts()).toHaveLength(0);
  });
});
