import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard.js';
import { DatabaseService, fail, success } from '../common/database.service.js';

type NotificationRow = {
  event_key: string;
  kind: string;
  title: string;
  body: string;
  medical_record_id: number;
  occurred_at: Date;
  read: boolean;
};

@Injectable()
export class NotificationsService {
  constructor(private readonly db: DatabaseService) {}

  private async events(user: AuthenticatedUser): Promise<NotificationRow[]> {
    return this.db.transaction(async (tx) => {
      const role = (await tx.query<{ role: string }>('SELECT base_role($1) AS role', [user.roleId])).rows[0]?.role;
      if (!['patient', 'doctor', 'admin'].includes(role)) return [];
      const result = await tx.query<NotificationRow>(`
        WITH RECURSIVE inherited_roles AS (
          SELECT role_id, parent_role_id FROM roles WHERE role_id=$3
          UNION
          SELECT parent.role_id, parent.parent_role_id FROM roles parent
          JOIN inherited_roles child ON child.parent_role_id=parent.role_id
        ), readable AS (
          -- Only announce data the account may open through its own endpoint.
          SELECT endpoint.path FROM api_endpoints endpoint
          WHERE endpoint.method='GET' AND (endpoint.is_public=1 OR EXISTS (
            SELECT 1 FROM permissions_endpoints pe JOIN role_permissions rp USING (permission_id)
            WHERE pe.endpoint_id=endpoint.endpoint_id
              AND rp.role_id IN (SELECT role_id FROM inherited_roles)))
        ), today AS (
          SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day
        ), uas7_weeks AS (
          -- Same rule as the weekly UAS7 endpoint: seven scored days totalling 28 or more is severe.
          SELECT score.patient_id, score.medical_record_id, score.score_date, score.created_at,
                 sum(score.daily_score) OVER week AS total,
                 count(*) OVER week = 7 AND sum(score.daily_score) OVER week >= 28 AS severe
          FROM uas7_scores score
          JOIN medical_records record USING (medical_record_id)
          WHERE $2='doctor' AND record.assigned_doctor_id=$1
          WINDOW week AS (PARTITION BY score.patient_id ORDER BY score.score_date
            RANGE BETWEEN INTERVAL '6 days' PRECEDING AND CURRENT ROW)
        ), events AS (
          SELECT 'record:' || r.medical_record_id || ':' || r.status AS event_key,
                 'record' AS kind,
                 CASE WHEN r.status='pending' THEN 'Bệnh án chờ tiếp nhận'
                      WHEN r.status='completed' THEN 'Bệnh án đã hoàn tất'
                      ELSE 'Bệnh án đang được khám' END AS title,
                 'Bệnh án #' || r.medical_record_id AS body,
                 r.medical_record_id,
                 CASE r.status WHEN 'pending' THEN r.created_at
                      WHEN 'completed' THEN r.completed_at
                      ELSE LEAST(r.accepted_at, r.updated_at) END AS occurred_at
          FROM medical_records r
          WHERE (($2='patient' AND r.patient_id=$1 AND r.status IN ('in_progress','completed'))
             OR ($2='admin' AND r.status='pending')
             OR ($2='doctor' AND r.status='pending' AND r.assigned_doctor_id IS NULL))

          UNION ALL
          -- The hash makes a corrected result unread again; re-saving the same value does not.
          SELECT 'lab:' || result.lab_result_id || ':' ||
                   left(md5(result.result_value || chr(31) || COALESCE(result.note,'')), 12), 'lab', 'Có kết quả xét nghiệm',
                 item.test_name || ' · Bệnh án #' || record.medical_record_id,
                 record.medical_record_id, result.updated_at
          FROM lab_results result
          JOIN lab_request_items item USING (lab_request_item_id)
          JOIN lab_requests request USING (lab_request_id)
          JOIN medical_records record ON record.medical_record_id=request.medical_record_id
          WHERE $2='patient' AND record.patient_id=$1

          UNION ALL
          SELECT 'prescription:' || prescription.prescription_id, 'prescription',
                 'Có đơn thuốc mới', 'Bệnh án #' || record.medical_record_id,
                 record.medical_record_id, prescription.created_at
          FROM prescriptions prescription
          JOIN medical_records record USING (medical_record_id)
          WHERE $2='patient' AND record.patient_id=$1

          UNION ALL
          -- Matching real calendar days also skips invalid text such as 2026-02-31.
          SELECT 'followup:' || answer.answer_id || ':' || answer.answer_text, 'followup',
                 CASE $2 WHEN 'doctor' THEN 'Bệnh nhân sắp tái khám' ELSE 'Ngày tái khám dự kiến' END,
                 CASE $2 WHEN 'doctor' THEN patient.full_name || ' · ' ELSE '' END ||
                   'Bệnh án #' || record.medical_record_id || ' · ' || to_char(visit.day, 'DD/MM/YYYY'),
                 record.medical_record_id,
                 GREATEST(answer.updated_at, (visit.day - visit.notice) AT TIME ZONE 'Asia/Ho_Chi_Minh')
          FROM today
          CROSS JOIN LATERAL (
            SELECT today.day + ahead AS day, make_interval(days => window_days) AS notice
            FROM (SELECT CASE $2 WHEN 'doctor' THEN 7 ELSE 30 END AS window_days) span,
                 generate_series(0, window_days) ahead
          ) visit
          JOIN answers answer ON answer.answer_text=visit.day::text
          JOIN medical_records record USING (medical_record_id)
          JOIN users patient ON patient.user_id=record.patient_id
          WHERE right(answer.question_id, 9) = '_FOLLOWUP'
            AND (($2='patient' AND record.patient_id=$1)
              OR ($2='doctor' AND record.assigned_doctor_id=$1))

          UNION ALL
          -- Pending requests only: once results arrive the 'lab' events take over.
          SELECT 'lab_request:' || request.lab_request_id, 'lab_request', 'Có chỉ định xét nghiệm',
                 (SELECT count(*) FROM lab_request_items item WHERE item.lab_request_id=request.lab_request_id)
                   || ' xét nghiệm · Bệnh án #' || record.medical_record_id,
                 record.medical_record_id, request.created_at
          FROM lab_requests request
          JOIN medical_records record USING (medical_record_id)
          WHERE $2='patient' AND record.patient_id=$1 AND request.status<>'completed'

          UNION ALL
          -- One row per record; a newer change gets a new key and is unread again.
          SELECT 'update:' || record.medical_record_id || ':' ||
                   floor(extract(epoch FROM change.changed_at) * 1000)::bigint,
                 'update', 'Bệnh nhân bổ sung thông tin',
                 patient.full_name || ' · Bệnh án #' || record.medical_record_id,
                 record.medical_record_id, change.changed_at
          FROM medical_records record
          JOIN users patient ON patient.user_id=record.patient_id
          CROSS JOIN LATERAL (
            SELECT max(moment) AS changed_at FROM (
              SELECT max(answer.updated_at) AS moment FROM answers answer
              WHERE answer.medical_record_id=record.medical_record_id AND answer.answered_by=record.patient_id
              UNION ALL
              SELECT max(link.created_at) FROM answer_images link
              JOIN answers answer USING (answer_id)
              JOIN media_attachments media USING (attachment_id)
              WHERE answer.medical_record_id=record.medical_record_id AND media.user_id=record.patient_id
              UNION ALL
              SELECT max(photo.created_at) FROM lesion_photos photo
              JOIN lesion_episodes episode USING (episode_id)
              WHERE episode.medical_record_id=record.medical_record_id
            ) moments
          ) change
          WHERE $2='doctor' AND record.assigned_doctor_id=$1 AND record.status<>'pending'
            AND change.changed_at > COALESCE(record.accepted_at, record.updated_at)

          UNION ALL
          -- Keyed by the day the severe run began, so it alerts once per run, not daily.
          SELECT 'uas7:' || latest.patient_id || ':' || run.started_on, 'uas7', 'UAS7 ở mức nặng',
                 patient.full_name || ' · ' || latest.total || '/42 điểm, 7 ngày đến ' ||
                   to_char(latest.score_date, 'DD/MM/YYYY'),
                 latest.medical_record_id, run.occurred_at
          FROM (SELECT DISTINCT ON (patient_id) * FROM uas7_weeks ORDER BY patient_id, score_date DESC) latest
          JOIN users patient ON patient.user_id=latest.patient_id
          JOIN medical_records record ON record.medical_record_id=latest.medical_record_id
          CROSS JOIN today
          CROSS JOIN LATERAL (
            SELECT score_date AS started_on, created_at AS occurred_at FROM uas7_weeks week
            WHERE week.patient_id=latest.patient_id AND week.score_date > COALESCE((
              SELECT max(calm.score_date) FROM uas7_weeks calm
              WHERE calm.patient_id=latest.patient_id AND NOT calm.severe), '-infinity'::date)
            ORDER BY score_date LIMIT 1
          ) run
          WHERE latest.severe AND record.followup_active AND latest.score_date > today.day - 7
        )
        SELECT events.*, reads.read_at IS NOT NULL AS read
        FROM events LEFT JOIN notification_reads reads
          ON reads.user_id=$1 AND reads.event_key=events.event_key
        WHERE EXISTS (SELECT 1 FROM readable WHERE path='/api/v1/medical_records/:id')
          AND (events.kind NOT IN ('lab','lab_request') OR EXISTS (SELECT 1 FROM readable WHERE path='/api/v1/lab-results/:record_id'))
          AND (events.kind<>'prescription' OR EXISTS (SELECT 1 FROM readable WHERE path='/api/v1/prescriptions/:medical_record_id'))
          AND (events.kind NOT IN ('followup','update') OR EXISTS (SELECT 1 FROM readable WHERE path='/api/v1/medical_records/:id/answers'))
          AND (events.kind<>'uas7' OR EXISTS (SELECT 1 FROM readable WHERE path='/api/v1/uas7-scores/week/:patient_id'))
        ORDER BY events.occurred_at DESC, events.event_key DESC
        LIMIT 100
      `, [user.userId, role, user.roleId]);
      return result.rows;
    });
  }

  async list(user: AuthenticatedUser) {
    const data = await this.events(user);
    return { ...success(data), unread_count: data.filter((item) => !item.read).length };
  }

  async markRead(user: AuthenticatedUser, key: string) {
    if (!key || key.length > 150) fail('2003', 'Invalid notification key');
    const data = await this.events(user);
    if (!data.some((item) => item.event_key === key)) fail('2008', 'Notification not found', 404);
    await this.db.transaction((tx) => tx.query(
      'INSERT INTO notification_reads(user_id,event_key) VALUES($1,$2) ON CONFLICT DO NOTHING',
      [user.userId, key],
    ));
    return success({});
  }

  async markAllRead(user: AuthenticatedUser) {
    const data = await this.events(user);
    const unread = data.filter((item) => !item.read).map((item) => item.event_key);
    if (unread.length) await this.db.transaction((tx) => tx.query(
      `INSERT INTO notification_reads(user_id,event_key)
       SELECT $1, unnest($2::text[]) ON CONFLICT DO NOTHING`,
      [user.userId, unread],
    ));
    return success({});
  }
}
