import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DatabaseService, fail, success } from '../common/database.service.js';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard.js';

const TOKEN_PATTERN = /^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]+\]$/;

@Injectable()
export class PushService implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly db: DatabaseService) {}

  async onModuleInit() {
    await this.db.transaction(async (tx) => {
      await tx.query(`CREATE TABLE IF NOT EXISTS uas7_push_subscriptions (
        expo_token text PRIMARY KEY,
        user_id integer NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
        timezone_offset_minutes integer NOT NULL CHECK (timezone_offset_minutes BETWEEN -840 AND 840),
        sent_on date,
        updated_at timestamptz NOT NULL DEFAULT now()
      )`);
      await tx.query('CREATE INDEX IF NOT EXISTS idx_uas7_push_user ON uas7_push_subscriptions(user_id)');
    });
    this.timer = setInterval(() => { void this.sendDueReminders().catch(() => undefined); }, 60_000);
    this.timer.unref?.();
  }

  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  async register(user: AuthenticatedUser, body: unknown) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) fail('2007', 'Invalid request body');
    const input = body as { expo_token?: unknown; timezone_offset_minutes?: unknown };
    if (typeof input.expo_token !== 'string' || !TOKEN_PATTERN.test(input.expo_token)) fail('2003', 'Invalid Expo push token');
    if (!Number.isInteger(input.timezone_offset_minutes) || (input.timezone_offset_minutes as number) < -840 || (input.timezone_offset_minutes as number) > 840) fail('2003', 'Invalid timezone offset');
    await this.db.transaction(async (tx) => {
      const role = await tx.query('SELECT base_role(role_id) AS role FROM users WHERE user_id=$1 AND is_active=1', [user.userId]);
      if (role.rows[0]?.role !== 'patient') fail('3101', 'Patient role required', 403);
      await tx.query(`INSERT INTO uas7_push_subscriptions(expo_token,user_id,timezone_offset_minutes)
        VALUES($1,$2,$3) ON CONFLICT(expo_token) DO UPDATE SET user_id=EXCLUDED.user_id,
        timezone_offset_minutes=EXCLUDED.timezone_offset_minutes,updated_at=now()`,
      [input.expo_token, user.userId, input.timezone_offset_minutes]);
    });
    return success({});
  }

  async unregister(user: AuthenticatedUser, body: unknown) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) fail('2007', 'Invalid request body');
    const token = (body as { expo_token?: unknown }).expo_token;
    if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) fail('2003', 'Invalid Expo push token');
    await this.db.transaction((tx) => tx.query('DELETE FROM uas7_push_subscriptions WHERE expo_token=$1 AND user_id=$2', [token, user.userId]));
    return success({});
  }

  private async sendDueReminders() {
    const due = await this.db.transaction(async (tx) => {
      const result = await tx.query<{ expo_token: string }>(`SELECT s.expo_token
        FROM uas7_push_subscriptions s JOIN users u ON u.user_id=s.user_id
        WHERE u.is_active=1
          AND EXTRACT(HOUR FROM now() AT TIME ZONE 'UTC' + s.timezone_offset_minutes * INTERVAL '1 minute') = 20
          AND s.sent_on IS DISTINCT FROM (now() AT TIME ZONE 'UTC' + s.timezone_offset_minutes * INTERVAL '1 minute')::date
          AND EXISTS (SELECT 1 FROM medical_records r WHERE r.patient_id=s.user_id AND r.status IN ('in_progress','completed') AND r.followup_active=true)
          AND NOT EXISTS (SELECT 1 FROM uas7_scores score WHERE score.patient_id=s.user_id
            AND score.score_date=(now() AT TIME ZONE 'UTC' + s.timezone_offset_minutes * INTERVAL '1 minute')::date)
        FOR UPDATE OF s SKIP LOCKED LIMIT 100`);
      for (const row of result.rows) await tx.query(`UPDATE uas7_push_subscriptions SET sent_on=(now() AT TIME ZONE 'UTC' + timezone_offset_minutes * INTERVAL '1 minute')::date WHERE expo_token=$1`, [row.expo_token]);
      return result.rows;
    });
    if (!due.length) return;
    try {
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(due.map(({ expo_token }) => ({ to: expo_token, title: 'Nhắc chấm UAS7', body: 'Ghi nhận triệu chứng hôm nay trong May Day.', data: { destination: 'uas7' } }))),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`Expo push API returned ${response.status}`);
      const tickets = await response.json() as { data?: { status?: string; details?: { error?: string } }[] };
      const invalid = due.filter((_, index) => tickets.data?.[index]?.details?.error === 'DeviceNotRegistered');
      if (invalid.length) await this.db.transaction(async (tx) => {
        for (const item of invalid) await tx.query('DELETE FROM uas7_push_subscriptions WHERE expo_token=$1', [item.expo_token]);
      });
    } catch (error) {
      await this.db.transaction(async (tx) => {
        for (const item of due) await tx.query('UPDATE uas7_push_subscriptions SET sent_on=NULL WHERE expo_token=$1', [item.expo_token]);
      });
      throw error;
    }
  }
}
