// Bản sao nội dung của backend (backend/src/red-flag/red-flag.content.ts).
// App dùng bản này khi chưa tải được /red-flag/config, để cảnh báo phản vệ
// vẫn hiện được lúc mất mạng. Sửa câu chữ thì sửa cả hai nơi.
export type RedFlagQuestion = { code: string; text: string };

export type RedFlagConfig = {
  version: number;
  emergency_number: string;
  questions: RedFlagQuestion[];
  alert: { title: string; message: string; call_prompt: string };
  first_aid: string;
};

export type RedFlagResult = {
  result: 'red_flag' | 'clear';
  matched: string[];
  next_step: 'emergency' | 'signup';
  emergency_number: string;
  version: number;
};

export const BUNDLED_RED_FLAG_CONFIG: RedFlagConfig = {
  version: 1,
  emergency_number: '115',
  questions: [
    { code: 'DYSPNEA', text: 'Khó thở, thở khò khè hoặc cảm giác nghẹn họng' },
    {
      code: 'SYNCOPE',
      text: 'Chóng mặt, xây xẩm mặt mày, tức ngực hoặc cảm thấy sắp ngất',
    },
    { code: 'ANGIOEDEMA', text: 'Sưng nề nhanh ở môi, lưỡi hoặc cổ họng' },
    { code: 'GI', text: 'Đau bụng quặn hoặc nôn mửa liên tục' },
  ],
  alert: {
    title: 'NGUY CƠ PHẢN VỆ',
    message:
      'Đến ngay cơ sở y tế gần nhất hoặc dùng Adrenalin nếu có sẵn. Không tiếp tục khai báo trong app.',
    call_prompt: 'Bạn có muốn gọi cấp cứu ngay bây giờ không?',
  },
  first_aid:
    'Trong lúc chờ: nằm đầu thấp, kê cao chân, không đứng lên đột ngột. Nếu có bút Adrenalin, tiêm mặt ngoài giữa đùi.',
};

/** Cùng quy tắc với backend: có ít nhất một dấu hiệu là báo động đỏ. */
export function evaluateLocally(
  config: RedFlagConfig,
  answers: string[],
): RedFlagResult {
  const known = new Set(config.questions.map((question) => question.code));
  const matched = [...new Set(answers)].filter((code) => known.has(code));
  const isRedFlag = matched.length > 0;
  return {
    result: isRedFlag ? 'red_flag' : 'clear',
    matched,
    next_step: isRedFlag ? 'emergency' : 'signup',
    emergency_number: config.emergency_number,
    version: config.version,
  };
}

/** Câu phân nhánh cấp/mạn; giá trị trùng `option_value` của /medical_records/classify. */
export type IntakeDuration = 'lt6w' | 'gte6w';

export const INTAKE_DURATION_OPTIONS: {
  value: IntakeDuration;
  label: string;
  hint: string;
  branch: string;
}[] = [
  { value: 'gte6w', label: 'Rồi', hint: '≥ 6 tuần', branch: 'MÀY ĐAY MẠN TÍNH' },
  { value: 'lt6w', label: 'Chưa', hint: '< 6 tuần', branch: 'MÀY ĐAY CẤP' },
];

export function isIntakeDuration(value: unknown): value is IntakeDuration {
  return value === 'lt6w' || value === 'gte6w';
}
