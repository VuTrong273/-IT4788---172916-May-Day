import { ApiRequestError } from '@/api/client';
import { medicalRecordsApi, receivingDoctorLabel } from '@/features/doctor/medical-records-api';

declare const describe: (title: string, run: () => void) => void;
declare const test: (title: string, run: () => void) => void;
declare const expect: (value: unknown) => { toBe(expected: unknown): void };

describe('patient history', () => {
  const visit = { medical_record_id: 1, instructions: null, created_at: '2026-01-01' };
  test('shows the receiving doctor on a completed visit', () => {
    expect(receivingDoctorLabel({ ...visit, status: 'completed', assigned_doctor_name: ' Nguyễn An ' }))
      .toBe('Bác sĩ tiếp nhận: Nguyễn An');
  });
  test('distinguishes an unassigned visit from a missing historical name', () => {
    expect(receivingDoctorLabel({ ...visit, status: 'pending', assigned_doctor_id: null }))
      .toBe('Chưa có bác sĩ tiếp nhận');
    expect(receivingDoctorLabel({ ...visit, status: 'completed', assigned_doctor_name: null }))
      .toBe('Chưa có thông tin bác sĩ tiếp nhận');
  });
});

describe('medical-record API input validation', () => {
  test('refuses to submit an empty answers collection', async () => {
    let caught: unknown;
    try {
      await medicalRecordsApi.saveAnswers(
        {
          token: 'test-token',
          user: { user_id: 15, full_name: 'Test', phone: '000', role_id: 3 },
        },
        101,
        [],
      );
    } catch (error) {
      caught = error;
    }

    expect(caught instanceof ApiRequestError).toBe(true);
    expect(caught instanceof ApiRequestError ? caught.apiCode : null).toBe('4007');
  });
});
