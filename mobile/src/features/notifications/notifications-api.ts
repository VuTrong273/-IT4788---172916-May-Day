import { apiRequest, requireApiCode, type ApiEnvelope } from '@/api/client';
import type { Session } from '@/features/auth/session';

export type NotificationEvent = {
  event_key: string;
  kind: 'record' | 'lab' | 'prescription' | 'followup' | 'lab_request' | 'update' | 'uas7';
  title: string;
  body: string;
  medical_record_id: number;
  occurred_at: string;
  read: boolean;
};

type ListResponse = ApiEnvelope<NotificationEvent[]> & { unread_count: number };

export const notificationsApi = {
  async list(session: Session) {
    const response = await apiRequest<ListResponse>({ method: 'get', url: '/notifications' }, session.token);
    return requireApiCode(response, ['1000'], 'GET /notifications');
  },
  async read(session: Session, key: string) {
    const response = await apiRequest<ApiEnvelope<unknown>>({ method: 'put', url: `/notifications/${encodeURIComponent(key)}/read` }, session.token);
    requireApiCode(response, ['1000'], 'PUT /notifications/:key/read');
  },
  async readAll(session: Session) {
    const response = await apiRequest<ApiEnvelope<unknown>>({ method: 'put', url: '/notifications/read-all' }, session.token);
    requireApiCode(response, ['1000'], 'PUT /notifications/read-all');
  },
};
