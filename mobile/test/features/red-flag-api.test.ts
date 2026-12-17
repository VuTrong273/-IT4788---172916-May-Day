import { beforeEach, describe, expect, jest, test } from '@jest/globals';

import { apiRequest } from '@/api/client';
import { redFlagApi } from '@/features/red-flag/red-flag-api';
import {
  BUNDLED_RED_FLAG_CONFIG,
  evaluateLocally,
  isIntakeDuration,
} from '@/features/red-flag/red-flag-content';

jest.mock('@/api/client', () => {
  const actual = jest.requireActual('@/api/client') as typeof import('@/api/client');
  return { ...actual, apiRequest: jest.fn() };
});

const request = apiRequest as unknown as jest.Mock<(...args: unknown[]) => Promise<unknown>>;

describe('red flag screening rule', () => {
  test('any selected sign raises the alarm; none clears', () => {
    expect(evaluateLocally(BUNDLED_RED_FLAG_CONFIG, []).result).toBe('clear');
    expect(evaluateLocally(BUNDLED_RED_FLAG_CONFIG, ['GI', 'GI'])).toEqual(
      expect.objectContaining({ result: 'red_flag', matched: ['GI'], next_step: 'emergency' }),
    );
  });

  test('ignores codes that are not in the questionnaire', () => {
    expect(evaluateLocally(BUNDLED_RED_FLAG_CONFIG, ['FEVER']).result).toBe('clear');
  });

  test('accepts only the two intake durations used by /medical_records/classify', () => {
    expect(isIntakeDuration('lt6w')).toBe(true);
    expect(isIntakeDuration('gte6w')).toBe(true);
    expect(isIntakeDuration('6w')).toBe(false);
    expect(isIntakeDuration(undefined)).toBe(false);
  });
});

describe('red flag API with offline fallback', () => {
  beforeEach(() => {
    request.mockReset();
  });

  test('uses the server configuration when it is valid', async () => {
    const server = { ...BUNDLED_RED_FLAG_CONFIG, emergency_number: '1900' };
    request.mockResolvedValueOnce({ code: '1000', message: 'OK', data: server });
    await expect(redFlagApi.getConfig()).resolves.toEqual({ config: server, source: 'server' });
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'get', url: '/red-flag/config' }),
    );
  });

  test('falls back to bundled content when the server fails or returns junk', async () => {
    request.mockRejectedValueOnce(new Error('offline'));
    await expect(redFlagApi.getConfig()).resolves.toEqual({
      config: BUNDLED_RED_FLAG_CONFIG,
      source: 'bundled',
    });
    request.mockResolvedValueOnce({ code: '1000', message: 'OK', data: { questions: [] } });
    await expect(redFlagApi.getConfig()).resolves.toEqual(
      expect.objectContaining({ source: 'bundled' }),
    );
  });

  test('sends answers for server evaluation', async () => {
    const result = {
      result: 'red_flag',
      matched: ['DYSPNEA'],
      next_step: 'emergency',
      emergency_number: '115',
      version: 1,
    };
    request.mockResolvedValueOnce({ code: '1000', message: 'OK', data: result });
    await expect(redFlagApi.evaluate(BUNDLED_RED_FLAG_CONFIG, ['DYSPNEA'])).resolves.toEqual(result);
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'post', url: '/red-flag/evaluate', data: { answers: ['DYSPNEA'] } }),
    );
  });

  test('still raises the alarm offline and never lets the server downgrade it', async () => {
    request.mockRejectedValueOnce(new Error('offline'));
    await expect(redFlagApi.evaluate(BUNDLED_RED_FLAG_CONFIG, ['SYNCOPE'])).resolves.toEqual(
      expect.objectContaining({ result: 'red_flag' }),
    );
    request.mockResolvedValueOnce({
      code: '1000',
      message: 'OK',
      data: { result: 'clear', matched: [], next_step: 'signup', emergency_number: '115', version: 1 },
    });
    await expect(redFlagApi.evaluate(BUNDLED_RED_FLAG_CONFIG, ['SYNCOPE'])).resolves.toEqual(
      expect.objectContaining({ result: 'red_flag' }),
    );
  });
});
