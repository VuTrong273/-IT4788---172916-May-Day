import { today } from '@/features/event-time';
import {
  apiRequest,
  requireApiCode,
  type ApiEnvelope,
} from '@/api/client';
import type { Session } from '@/features/auth/session';
import { cachedRead } from '@/features/offline/cache';

export type PatientGender = 'male' | 'female' | 'other';

export type DoctorPatient = {
  user_id: number;
  full_name: string;
  phone: string;
  gender?: PatientGender;
  year_of_birth?: number;
  created_at?: string;
  career?: string | null;
  ethnic?: string | null;
  hamlet_address?: string | null;
  commune_address?: string | null;
  city_address?: string | null;
  work_place?: string | null;
  health_insurance_number?: string | null;
  health_insurance_validate?: string | null;
  next_of_kin_name?: string | null;
  next_of_kin_phone?: string | null;
  first_visit?: string | null;
};

export type DoctorPatientSearch = {
  phone?: string;
  full_name?: string;
};

export type CreateDoctorPatient = {
  full_name: string;
  phone: string;
  password: string;
  gender?: PatientGender;
  year_of_birth?: number;
  career?: string;
  ethnic?: string;
  hamlet_address?: string;
  commune_address?: string;
  city_address?: string;
  work_place?: string;
  health_insurance_number?: string;
  health_insurance_validate?: string;
  next_of_kin_name?: string;
  next_of_kin_phone?: string;
};

export type CreatedDoctorPatient = DoctorPatient & {
  role_id: number;
};

export function validatePatientSearch(criteria: DoctorPatientSearch): string | null {
  return criteria.phone?.trim() || criteria.full_name?.trim()
    ? null
    : 'Nhập họ tên hoặc số điện thoại để tìm kiếm.';
}

export type CreatePatientFieldErrors = Partial<Record<keyof CreateDoctorPatient, string>>;

const optionalTextLimits = {
  career: 150,
  ethnic: 50,
  hamlet_address: 150,
  commune_address: 150,
  city_address: 150,
  work_place: 255,
  health_insurance_number: 30,
  next_of_kin_name: 150,
  next_of_kin_phone: 20,
} as const;

function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month && date.getUTCDate() === day;
}

function utf8ByteLength(value: string): number {
  try {
    return encodeURIComponent(value).match(/%[\dA-F]{2}|./g)?.length ?? 0;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

export function validateCreatePatientFields(input: CreateDoctorPatient): CreatePatientFieldErrors {
  const errors: CreatePatientFieldErrors = {};
  if (!input.full_name.trim()) errors.full_name = 'Vui lòng nhập họ tên bệnh nhân.';
  else if (input.full_name.trim().length > 150) errors.full_name = 'Họ tên tối đa 150 ký tự.';

  if (!/^(03|05|07|08|09)\d{8}$/.test(input.phone.trim())) {
    errors.phone = 'Số điện thoại cần có 10 số và bắt đầu bằng 03, 05, 07, 08 hoặc 09.';
  }

  if (input.password.length < 6) errors.password = 'Mật khẩu cần có ít nhất 6 ký tự.';
  else if (utf8ByteLength(input.password) > 72) {
    errors.password = 'Mật khẩu tối đa 72 byte. Hãy rút ngắn mật khẩu.';
  }

  if (input.year_of_birth !== undefined &&
    (!Number.isInteger(input.year_of_birth) || input.year_of_birth < 1900 || input.year_of_birth > Number(today().slice(0, 4)))) {
    errors.year_of_birth = `Năm sinh phải từ 1900 đến ${Number(today().slice(0, 4))}.`;
  }

  if (input.health_insurance_validate && !isCalendarDate(input.health_insurance_validate.trim())) {
    errors.health_insurance_validate = /^\d{4}-\d{2}-\d{2}$/.test(input.health_insurance_validate.trim())
      ? 'Ngày không tồn tại. Kiểm tra lại ngày và tháng (ví dụ tháng 2 không có ngày 30).'
      : 'Nhập đủ ngày/tháng/năm theo dạng DD/MM/YYYY, ví dụ 31/12/2027.';
  }

  if (input.next_of_kin_phone?.trim()) {
    const phone = input.next_of_kin_phone.trim();
    const digits = phone.replace(/\D/g, '');
    if (!/^[+()\d\s-]+$/.test(phone) || digits.length < 9 || digits.length > 15) {
      errors.next_of_kin_phone = 'Nhập số liên hệ gồm 9–15 chữ số, có thể dùng dấu +, khoảng trắng hoặc dấu gạch ngang.';
    }
  }

  for (const [key, limit] of Object.entries(optionalTextLimits) as [keyof typeof optionalTextLimits, number][]) {
    if (input[key] && input[key]!.trim().length > limit) {
      errors[key] = `Tối đa ${limit} ký tự.`;
    }
  }
  return errors;
}

export function validateCreatePatient(input: CreateDoctorPatient): string | null {
  return Object.values(validateCreatePatientFields(input))[0] ?? null;
}

export const doctorPatientsApi = {
  async search(session: Session, criteria: DoctorPatientSearch): Promise<DoctorPatient[]> {
    return cachedRead(session, `patients.search.${JSON.stringify(criteria)}`, async () => {
    const response = await apiRequest<ApiEnvelope<DoctorPatient[]>>(
      {
        method: 'get',
        url: '/doctor/patients/search',
        params: {
          phone: criteria.phone?.trim() || undefined,
          full_name: criteria.full_name?.trim() || undefined,
        },
      },
      session.token,
    );
    return requireApiCode(response, ['1000'], 'GET /doctor/patients/search').data;
    });
  },

  async create(session: Session, patient: CreateDoctorPatient): Promise<CreatedDoctorPatient> {
    const response = await apiRequest<ApiEnvelope<CreatedDoctorPatient>>(
      {
        method: 'post',
        url: '/doctor/patients',
        data: patient,
      },
      session.token,
    );
    return requireApiCode(response, ['1001'], 'POST /doctor/patients').data;
  },
};
