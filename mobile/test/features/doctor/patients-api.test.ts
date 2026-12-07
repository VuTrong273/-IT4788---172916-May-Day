import {
  validateCreatePatient,
  validateCreatePatientFields,
  validatePatientSearch,
  type CreateDoctorPatient,
} from '@/features/doctor/patients-api';

declare const describe: (title: string, run: () => void) => void;
declare const test: (title: string, run: () => void) => void;
declare const expect: (value: unknown) => {
  toBe(expected: unknown): void;
  toBeNull(): void;
  toContain(expected: unknown): void;
};

describe('doctor patient request validation', () => {
  const requiredPatient: CreateDoctorPatient = {
    full_name: 'Nguyễn Văn A',
    phone: '0912345678',
    password: 'Abc@1234',
  };

  test('requires at least one supported search criterion', () => {
    expect(validatePatientSearch({ phone: ' ', full_name: '' })).toBe(
      'Nhập họ tên hoặc số điện thoại để tìm kiếm.',
    );
    expect(validatePatientSearch({ full_name: '  Nguyễn  ' })).toBeNull();
    expect(validatePatientSearch({ phone: '0912' })).toBeNull();
  });

  test('validates required patient fields against the create contract', () => {
    expect(validateCreatePatient(requiredPatient)).toBeNull();
    expect(validateCreatePatient({ ...requiredPatient, phone: '0123456789' })).toContain('Số điện thoại');
    expect(validateCreatePatient({ ...requiredPatient, password: '12345' })).toContain('Mật khẩu');
  });

  test('validates optional year and health insurance date fields', () => {
    expect(validateCreatePatient({ ...requiredPatient, year_of_birth: 1995 })).toBeNull();
    expect(validateCreatePatient({ ...requiredPatient, year_of_birth: 1995.5 })).toContain('Năm sinh');
    expect(validateCreatePatient({
      ...requiredPatient,
      health_insurance_validate: '31/12/2027',
    })).toContain('DD/MM/YYYY');
  });

  test('reports each invalid field so the form can highlight all corrections', () => {
    const errors = validateCreatePatientFields({
      ...requiredPatient,
      full_name: ' ',
      phone: '0123456789',
      password: '12345',
      year_of_birth: 1899,
      health_insurance_validate: '2027-02-30',
      ethnic: 'x'.repeat(51),
      next_of_kin_phone: 'abc',
    });
    expect(errors.full_name).toContain('họ tên');
    expect(errors.phone).toContain('10 số');
    expect(errors.password).toContain('6 ký tự');
    expect(errors.year_of_birth).toContain('1900');
    expect(errors.health_insurance_validate).toContain('Ngày không tồn tại');
    expect(errors.ethnic).toContain('50 ký tự');
    expect(errors.next_of_kin_phone).toContain('9–15 chữ số');
  });

  test('accepts valid leap days and rejects passwords over the backend byte limit', () => {
    expect(validateCreatePatientFields({
      ...requiredPatient,
      health_insurance_validate: '2028-02-29',
    }).health_insurance_validate).toBe(undefined);
    expect(validateCreatePatientFields({
      ...requiredPatient,
      password: 'ấ'.repeat(25),
    }).password).toContain('72 byte');
  });
});
