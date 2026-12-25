import {
  ApiRequestError,
  apiClient,
  normalizeApiBaseUrl,
  setApiBaseUrl,
  toApiRequestError,
} from '@/api/client';
import { writeServerAddress } from '@/api/server-address';

jest.mock('@/api/server-address', () => ({
  readServerAddress: jest.fn(() => null),
  writeServerAddress: jest.fn(),
}));

describe('shared API transport configuration and error handling', () => {
  test('shows a Vietnamese message for an unassigned doctor', () => {
    const error = toApiRequestError({
      isAxiosError: true,
      response: {
        status: 403,
        data: { code: '3105', message: 'Doctor is not assigned to this medical record' },
      },
    });
    expect(error.message).toBe('Bạn chưa được phân công phụ trách bệnh án này.');
    expect(error.apiCode).toBe('3105');
  });

  test('normalizes an origin to one versioned API base path', () => {
    expect(normalizeApiBaseUrl('https://api.example.test')).toBe(
      'https://api.example.test/api/v1',
    );
    expect(normalizeApiBaseUrl('https://api.example.test/root/')).toBe(
      'https://api.example.test/root/api/v1',
    );
    expect(normalizeApiBaseUrl('https://api.example.test/api/v1/')).toBe(
      'https://api.example.test/api/v1',
    );
  });

  test('rejects non-absolute URLs and URLs containing query or credential data', () => {
    expect(() => normalizeApiBaseUrl('/api/v1')).toThrow();
    expect(() => normalizeApiBaseUrl('https://user:pass@example.test')).toThrow();
    expect(() => normalizeApiBaseUrl('https://example.test?token=unsafe')).toThrow();
  });

  test('switches the active API address and saves it for the next launch', () => {
    expect(setApiBaseUrl('http://172.22.27.96:3000')).toBe(
      'http://172.22.27.96:3000/api/v1',
    );
    expect(apiClient.defaults.baseURL).toBe('http://172.22.27.96:3000/api/v1');
    expect(writeServerAddress).toHaveBeenCalledWith('http://172.22.27.96:3000/api/v1');
    expect(() => setApiBaseUrl('http://user:secret@example.test')).toThrow();
    expect(apiClient.defaults.baseURL).toBe('http://172.22.27.96:3000/api/v1');
  });

  test('keeps HTTP status and API code and marks transient server failures retryable', () => {
    const mapped = toApiRequestError(
      {
        isAxiosError: true,
        response: {
          status: 503,
          data: { code: '9902', message: 'Dịch vụ tạm thời không khả dụng.' },
        },
      },
      'GET /profile',
    );

    expect(mapped).toBeInstanceOf(ApiRequestError);
    expect(mapped.kind).toBe('http');
    expect(mapped.status).toBe(503);
    expect(mapped.apiCode).toBe('9902');
    expect(mapped.operation).toBe('GET /profile');
    expect(mapped.retryable).toBe(true);
    expect(mapped.message).toBe('Dịch vụ tạm thời không khả dụng.');
  });

  test('identifies timeouts without exposing transport internals', () => {
    const mapped = toApiRequestError({
      isAxiosError: true,
      code: 'ECONNABORTED',
    });

    expect(mapped.kind).toBe('timeout');
    expect(mapped.retryable).toBe(true);
    expect(mapped.message).not.toContain('ECONNABORTED');
  });

});
