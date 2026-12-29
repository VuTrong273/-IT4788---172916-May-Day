import { ApiError, apiRequest, unwrapEnvelope } from '@/lib/api/client';
import type { Session } from '@/features/auth/auth-types';

export type RecordStatus = 'pending' | 'in_progress' | 'completed';

export type MedicalRecord = {
  medical_record_id: number;
  patient_id: number;
  assigned_doctor_id: number | null;
  template_id: string;
  status: RecordStatus;
  created_at: string;
};

export type MedicalRecordDetail = MedicalRecord & {
  followup_active?: boolean;
  created_by: number | null;
  instructions: string | null;
  completed_at: string | null;
  updated_at: string;
};

export type MedicalRecordSummary = {
  medical_record_id: number;
  patient_name: string | null;
  status: RecordStatus;
  created_at: string;
};

type RecordListResponse = {
  code: string;
  message: string;
  data: MedicalRecord[];
  total: number;
  page: number;
  limit: number;
};

export async function listMedicalRecords(session: Session, options: {
  page?: number;
  limit?: number;
  status?: RecordStatus;
  signal?: AbortSignal;
} = {}) {
  const params = new URLSearchParams({ page: String(options.page ?? 1), limit: String(options.limit ?? 20) });
  if (options.status) params.set('status', options.status);
  return apiRequest<RecordListResponse>(`/medical_records/all?${params}`, { token: session.token, signal: options.signal });
}

export async function getMedicalRecord(session: Session, id: number, includeSummary = true) {
  const [recordResponse, summaryResponse] = await Promise.all([
    apiRequest(`/medical_records/${id}`, { token: session.token }),
    includeSummary ? apiRequest(`/medical_records/${id}/summary`, { token: session.token }).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 401) throw error;
      return { data: null };
    }) : Promise.resolve({ data: null }),
  ]);
  return {
    record: unwrapEnvelope<MedicalRecordDetail>(recordResponse),
    summary: unwrapEnvelope<MedicalRecordSummary>(summaryResponse),
  };
}

export function acceptMedicalRecord(session: Session, id: number) {
  return apiRequest(`/medical_records/${id}/accept`, {
    method: 'POST', body: '{}', token: session.token,
  }).then((response) => unwrapEnvelope<Pick<MedicalRecord, 'medical_record_id' | 'assigned_doctor_id' | 'status'>>(response));
}
