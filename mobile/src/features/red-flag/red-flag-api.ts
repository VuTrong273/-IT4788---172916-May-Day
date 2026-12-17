import { apiRequest, requireApiCode, type ApiEnvelope } from '@/api/client';

import {
  BUNDLED_RED_FLAG_CONFIG,
  evaluateLocally,
  type RedFlagConfig,
  type RedFlagResult,
} from './red-flag-content';

// Người đang khó thở không thể chờ mạng: hết thời gian này là dùng bản trong app.
const RED_FLAG_TIMEOUT_MS = 2_500;

function isConfig(value: unknown): value is RedFlagConfig {
  const config = value as RedFlagConfig | undefined;
  return (
    !!config &&
    typeof config.emergency_number === 'string' &&
    /^[0-9]{3,15}$/.test(config.emergency_number) &&
    Array.isArray(config.questions) &&
    config.questions.length > 0 &&
    config.questions.every(
      (question) =>
        typeof question?.code === 'string' && typeof question?.text === 'string',
    ) &&
    typeof config.alert?.message === 'string' &&
    typeof config.first_aid === 'string'
  );
}

function isResult(value: unknown): value is RedFlagResult {
  const result = value as RedFlagResult | undefined;
  return (
    !!result &&
    (result.result === 'red_flag' || result.result === 'clear') &&
    Array.isArray(result.matched)
  );
}

export const redFlagApi = {
  /** Nội dung từ máy chủ; lỗi hoặc dữ liệu lạ thì trả bản đóng gói sẵn. */
  async getConfig(): Promise<{ config: RedFlagConfig; source: 'server' | 'bundled' }> {
    try {
      const response = await apiRequest<ApiEnvelope<unknown>>({
        method: 'get',
        url: '/red-flag/config',
        timeout: RED_FLAG_TIMEOUT_MS,
      });
      requireApiCode(response, ['1000'], 'GET /red-flag/config');
      if (isConfig(response.data)) return { config: response.data, source: 'server' };
    } catch {
      // Dùng bản đóng gói.
    }
    return { config: BUNDLED_RED_FLAG_CONFIG, source: 'bundled' };
  },

  /**
   * Gửi câu trả lời cho máy chủ đánh giá. Không gọi được thì tính ngay trên
   * máy bằng cùng quy tắc, để màn hình cảnh báo không bao giờ bị chặn.
   */
  async evaluate(config: RedFlagConfig, answers: string[]): Promise<RedFlagResult> {
    const local = evaluateLocally(config, answers);
    try {
      const response = await apiRequest<ApiEnvelope<unknown>>({
        method: 'post',
        url: '/red-flag/evaluate',
        data: { answers: local.matched },
        timeout: RED_FLAG_TIMEOUT_MS,
      });
      requireApiCode(response, ['1000'], 'POST /red-flag/evaluate');
      if (!isResult(response.data)) return local;
      // Không để máy chủ hạ mức cảnh báo mà app đã thấy.
      return local.result === 'red_flag' && response.data.result !== 'red_flag'
        ? local
        : response.data;
    } catch {
      return local;
    }
  },
};
