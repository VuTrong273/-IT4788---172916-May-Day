import { authApi } from '@/features/auth/auth-api';
import { saveSession, type Session } from '@/features/auth/session';
import { medicalRecordsApi } from '@/features/doctor/medical-records-api';

import type { IntakeDuration } from './red-flag-content';

export type IntakeOutcome =
  | { kind: 'record'; recordId: number }
  | { kind: 'signed_in' }
  | { kind: 'login_required' };

/**
 * Sau khi đăng ký từ luồng sàng lọc: đăng nhập luôn rồi mở phiếu khám đúng
 * nhánh cấp/mạn bằng các API có sẵn (/auth/login → /medical_records/classify
 * → POST /medical_records). Bước nào lỗi thì dừng ở trạng thái an toàn gần nhất.
 */
export async function startIntakeAfterSignup(input: {
  phone: string;
  password: string;
  intake: IntakeDuration;
}): Promise<IntakeOutcome> {
  let session: Session;
  try {
    const login = await authApi.login({ phone: input.phone, password: input.password });
    session = { token: login.data.token, user: login.data.user_info };
    await saveSession(session);
  } catch {
    return { kind: 'login_required' };
  }

  try {
    const template = await medicalRecordsApi.classify(session, [
      { question_id: 'Q_DURATION', option_value: input.intake },
    ]);
    const created = await medicalRecordsApi.create(session, {
      template_id: template.template_id,
    });
    if (Number.isSafeInteger(created.medical_record_id) && created.medical_record_id > 0) {
      return { kind: 'record', recordId: created.medical_record_id };
    }
  } catch {
    // Đã đăng nhập; bệnh nhân vẫn tạo được bệnh án từ trang chủ.
  }
  return { kind: 'signed_in' };
}
