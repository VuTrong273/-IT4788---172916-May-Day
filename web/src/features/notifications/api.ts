import { apiRequest, type ApiEnvelope } from '@/lib/api/client';
import type { Session } from '@/features/auth/auth-types';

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
  list: (session: Session) => apiRequest<ListResponse>('/notifications', { token: session.token }),
  read: (session: Session, key: string) => apiRequest(`/notifications/${encodeURIComponent(key)}/read`, { method: 'PUT', token: session.token }),
  readAll: (session: Session) => apiRequest('/notifications/read-all', { method: 'PUT', token: session.token }),
};
