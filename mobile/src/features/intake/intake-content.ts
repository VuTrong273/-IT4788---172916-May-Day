// Nội dung khai báo bệnh án nhánh A (cấp) và nhánh B (mạn) trong luồng sàng lọc,
// trước khi bệnh nhân có tài khoản. Chỉ ở phía app: câu trả lời lưu trên máy
// (intake-store.ts), chưa gửi máy chủ. Câu chữ theo slide "Mobile app mockup",
// chờ bác sĩ duyệt. A.1, B.1, B.2 làm đúng mockup; các phần khác tạm dùng
// một câu hỏi tự do (chữ hoặc ảnh) cho đến khi có thiết kế chi tiết.
import type { IntakeDuration } from '@/features/red-flag/red-flag-content';

export type IntakeBranch = 'acute' | 'chronic';
export type IntakeAnswers = Record<string, string>;

export type ChoiceOption = { value: string; label: string };

export type IntakeQuestion =
  | {
      id: string;
      kind: 'chips' | 'cards';
      label: string;
      options: ChoiceOption[];
      /** Chọn câu này thì xoá câu kia (A.1: chip "hoặc" ngày cụ thể). */
      clears?: string;
    }
  | { id: string; kind: 'date'; label: string; clears?: string }
  | { id: string; kind: 'textarea'; label: string; placeholder: string }
  | {
      id: string;
      kind: 'stepper';
      label: string;
      unit: string;
      min: number;
      max: number;
      initial: number;
    }
  /** Giá trị lưu là mảng URI ảnh dạng JSON. */
  | { id: string; kind: 'image'; label: string; maxImages: number };

export type IntakeSection = {
  slug: string;
  code: string;
  title: string;
  /** Mục tương ứng trên bệnh án giấy, hiện thành nhãn nhỏ. */
  paperRef?: string;
  questions: IntakeQuestion[];
  note?: (answers: IntakeAnswers) => string;
  /** Trả thông báo lỗi nếu chưa đủ để sang mục sau. */
  validate?: (answers: IntakeAnswers) => string | null;
  /** Mục con chỉ hiện theo câu trả lời trước đó (B.3, B.4 theo B.2). */
  visibleWhen?: (answers: IntakeAnswers) => boolean;
};

export type IntakeBranchConfig = {
  branch: IntakeBranch;
  duration: IntakeDuration;
  letter: 'A' | 'B';
  title: string;
  shortTitle: string;
  mapHint: string;
  accent: string;
  accentSoft: string;
  sections: IntakeSection[];
};

const MAX_ACUTE_DAYS = 42;
const SKIP_NOTE = 'Không có hoặc không rõ thì để trống.';

function daysSince(isoDate: string, today = new Date()): number {
  const [year, month, day] = isoDate.split('-').map(Number);
  const picked = Date.UTC(year, month - 1, day);
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((now - picked) / 86_400_000);
}

/** A.1: bắt buộc chọn một chip hoặc một ngày, và ngày phải trong vòng 6 tuần. */
export function validateAcuteOnset(answers: IntakeAnswers, today = new Date()): string | null {
  const range = answers.A1_ONSET_RANGE;
  const date = answers.A1_ONSET_DATE;
  if (!range && !date) return 'Hãy chọn khoảng thời gian hoặc một ngày cụ thể.';
  if (date && daysSince(date, today) > MAX_ACUTE_DAYS)
    return 'Ngày này đã quá 6 tuần. Nếu đúng, hãy quay lại bước trước và chọn “Rồi (≥ 6 tuần)”.';
  return null;
}

/** Phần chỉ có một câu hỏi tự do, không bắt buộc. */
function textSection(
  slug: string,
  code: string,
  title: string,
  label: string,
  placeholder: string,
  note: string = SKIP_NOTE,
): IntakeSection {
  return {
    slug,
    code,
    title,
    questions: [{ id: `${slug.toUpperCase()}_TEXT`, kind: 'textarea', label, placeholder }],
    note: () => note,
  };
}

const manifest = (answers: IntakeAnswers) => answers.B2_MANIFEST;

export const INTAKE_BRANCHES: Record<IntakeBranch, IntakeBranchConfig> = {
  acute: {
    branch: 'acute',
    duration: 'lt6w',
    letter: 'A',
    title: 'Bệnh án mày đay cấp',
    shortTitle: 'Mày đay cấp',
    mapHint: 'Bạn có thể dừng giữa chừng, app lưu tự động.',
    accent: '#07518A',
    accentSoft: '#E7F3FA',
    sections: [
      {
        slug: 'a1',
        code: 'A.1',
        title: 'Thời gian diễn biến',
        paperRef: 'BA CẤP 2.1',
        questions: [
          {
            id: 'A1_ONSET_RANGE',
            kind: 'chips',
            label: 'Đợt này xuất hiện từ khi nào?',
            clears: 'A1_ONSET_DATE',
            options: [
              { value: 'today', label: 'Hôm nay' },
              { value: '2d', label: '2 ngày trước' },
              { value: '1w', label: '1 tuần' },
              { value: '2_3w', label: '2–3 tuần' },
              { value: '4_6w', label: '4–6 tuần' },
            ],
          },
          {
            id: 'A1_ONSET_DATE',
            kind: 'date',
            label: 'HOẶC CHỌN NGÀY CỤ THỂ',
            clears: 'A1_ONSET_RANGE',
          },
        ],
        note: () =>
          'Bác sĩ dùng mốc này để đánh giá diễn biến đợt bệnh — hãy nhớ lại càng chính xác càng tốt.',
        validate: (answers) => validateAcuteOnset(answers),
      },
      textSection(
        'a2',
        'A.2',
        'Biểu hiện tại Da',
        'Đợt này bạn đang có biểu hiện gì ở da?',
        'Ví dụ: sẩn phù lan rộng ở lưng, sưng nề mí mắt, đỏ bừng mặt…',
      ),
      textSection(
        'a3',
        'A.3',
        'Biểu hiện Hô hấp',
        'Bạn có triệu chứng hô hấp nào không?',
        'Ví dụ: thở khò khè, tiếng rít, khó thở, nghẹn họng…',
        'Nếu đang khó thở hoặc nghẹn họng, hãy quay lại màn “Báo động đỏ” và gọi cấp cứu ngay.',
      ),
      textSection(
        'a4',
        'A.4',
        'Biểu hiện Tuần hoàn',
        'Bạn có thấy chóng mặt, hồi hộp, tim đập nhanh hoặc ngất không?',
        'Mô tả thời điểm và mức độ…',
      ),
      textSection(
        'a5',
        'A.5',
        'Biểu hiện Tiêu hoá',
        'Bạn có đau bụng, buồn nôn, nôn hoặc tiêu chảy không?',
        'Mô tả thời điểm và mức độ…',
      ),
      textSection(
        'a6',
        'A.6',
        'Nhiễm trùng gần đây',
        'Gần đây bạn có bị ho, sốt, đau họng, tiểu buốt hoặc mụn nhọt không?',
        'Ghi rõ xảy ra trước, cùng lúc hay sau khi nổi mày đay…',
      ),
      textSection(
        'a7',
        'A.7',
        'Điều trị đã dùng',
        'Bạn đã dùng thuốc gì cho đợt này?',
        'Tên thuốc, liều dùng và thấy đỡ hay không…',
      ),
      textSection(
        'a8',
        'A.8',
        'Tiền sử bản thân',
        'Bạn có bệnh nền hoặc từng bị dị ứng không?',
        'Ví dụ: hen, viêm mũi dị ứng, dị ứng thuốc hoặc thức ăn…',
      ),
      textSection(
        'a9',
        'A.9',
        'Tiền sử gia đình',
        'Trong gia đình có ai bị mày đay, dị ứng hoặc bệnh cơ địa không?',
        'Ghi rõ người thân và bệnh…',
      ),
    ],
  },
  chronic: {
    branch: 'chronic',
    duration: 'gte6w',
    letter: 'B',
    title: 'Bệnh án mạn tính',
    shortTitle: 'Mày đay mạn tính',
    mapHint:
      'Bạn có thể dừng giữa chừng, app lưu tự động. B.3 và B.4 chỉ hiện theo biểu hiện bạn chọn ở B.2.',
    accent: '#292326',
    accentSoft: '#F3F0EE',
    sections: [
      {
        slug: 'b1',
        code: 'B.1',
        title: 'Chẩn đoán trước khi đến khám',
        paperRef: 'BA MẠN A2',
        questions: [
          {
            id: 'B1_PRIOR_DIAGNOSIS',
            kind: 'textarea',
            label: 'Trước khi đến đây, bạn đã được chẩn đoán bệnh gì ở nơi khác chưa?',
            placeholder: 'Ví dụ: Mày đay mạn tính — khám tại phòng khám tư tháng 6/2026',
          },
          {
            id: 'B1_INITIAL_DIAGNOSIS',
            kind: 'textarea',
            label: 'Khi đăng ký khám hôm nay, bạn có được thông báo chẩn đoán ban đầu không?',
            placeholder: 'Nếu có, ghi lại đúng như bạn được thông báo…',
          },
        ],
        note: () => 'Không nhớ rõ thì để trống — bác sĩ sẽ hỏi lại khi khám.',
      },
      {
        slug: 'b2',
        code: 'B.2',
        title: 'Thời gian & biểu hiện bệnh',
        questions: [
          {
            id: 'B2_WEEKS',
            kind: 'stepper',
            label: 'Bạn bắt đầu có biểu hiện từ bao nhiêu tuần trước?',
            unit: 'tuần',
            min: 6,
            max: 520,
            initial: 6,
          },
          {
            id: 'B2_MANIFEST',
            kind: 'cards',
            label: 'Trong suốt thời gian bị bệnh, bạn có biểu hiện nào?',
            options: [
              { value: 'wheals', label: 'Chỉ nổi sẩn phù — mẩn đỏ, ngứa, mất trong 24 giờ' },
              { value: 'angioedema', label: 'Chỉ phù mạch — sưng mặt, môi, mí mắt, tay chân' },
              { value: 'both', label: 'Cả sẩn phù và phù mạch' },
            ],
          },
        ],
        note: (answers) =>
          manifest(answers) === 'wheals'
            ? 'Chọn “chỉ sẩn phù” → app hiện tiếp mục B.3.'
            : manifest(answers) === 'angioedema'
              ? 'Chọn “chỉ phù mạch” → app hiện tiếp mục B.4.'
              : manifest(answers) === 'both'
                ? 'Chọn “cả hai” → app hiện tiếp cả mục B.3 và B.4.'
                : 'Câu trả lời này quyết định mục B.3 và B.4 có hiện hay không.',
        validate: (answers) =>
          manifest(answers) ? null : 'Hãy chọn biểu hiện bạn gặp trong thời gian bị bệnh.',
      },
      {
        ...textSection(
          'b3',
          'B.3',
          'Đặc điểm sẩn phù',
          'Sẩn phù thường xuất hiện ở đâu, trong hoàn cảnh nào và kéo dài bao lâu?',
          'Ví dụ: khắp người, sau khi gãi hoặc mặc đồ chật, mất sau 2–6 giờ…',
        ),
        visibleWhen: (answers) => manifest(answers) !== 'angioedema',
      },
      {
        ...textSection(
          'b4',
          'B.4',
          'Đặc điểm phù mạch',
          'Bạn bị sưng ở vị trí nào, mỗi lần kéo dài bao lâu?',
          'Ví dụ: môi và mí mắt, 1–2 ngày, đã 1 lần phải đến viện…',
          'Nếu sưng họng kèm khó thở hoặc khó nuốt, hãy gọi cấp cứu ngay.',
        ),
        visibleWhen: (answers) => manifest(answers) !== 'wheals',
      },
      textSection(
        'b5',
        'B.5',
        'Các đợt bệnh trước đây',
        'Trước đợt này, bạn từng bị đợt tương tự chưa?',
        'Bắt đầu từ năm bao nhiêu tuổi, bao nhiêu đợt, có phải cấp cứu không…',
      ),
      textSection(
        'b6',
        'B.6',
        'Thuốc đã dùng trước khám',
        'Bạn đã dùng những thuốc gì trước khi đến khám?',
        'Tên thuốc, liều, thời gian dùng và mức độ đỡ…',
      ),
      textSection(
        'b7',
        'B.7',
        'Tiền sử bản thân',
        'Bạn có bệnh nền, bệnh tuyến giáp, bệnh tự miễn hoặc từng bị dị ứng, phản vệ không?',
        'Ghi rõ bệnh hoặc tác nhân gây dị ứng…',
      ),
      textSection(
        'b8',
        'B.8',
        'Tiền sử gia đình',
        'Trong gia đình có ai mắc mày đay mạn, bệnh tự miễn hoặc bệnh cơ địa không?',
        'Ghi rõ từng người, ví dụ: Mẹ — hen phế quản từ nhỏ…',
      ),
      textSection(
        'b9',
        'B.9',
        'Tuân thủ & đáp ứng điều trị',
        'Từ lần khám trước, bạn dùng thuốc thế nào và thấy đỡ đến đâu?',
        'Ví dụ: uống đều theo đơn, đỡ nhiều nhưng hay buồn ngủ…',
        'Đây là lần khám đầu tiên thì để trống.',
      ),
      {
        slug: 'b10',
        code: 'B.10',
        title: 'Ảnh tổn thương hiện tại',
        questions: [
          {
            id: 'B10_PHOTOS',
            kind: 'image',
            label: 'Chụp vùng da đang nổi mẩn hoặc sưng để bác sĩ xem trước khi khám',
            maxImages: 3,
          },
        ],
        note: () =>
          'Chụp vuông góc, đủ sáng, lấy cả vùng da lành xung quanh. Không có ảnh thì bỏ qua.',
      },
    ],
  },
};

export function isIntakeBranch(value: unknown): value is IntakeBranch {
  return value === 'acute' || value === 'chronic';
}

export function branchForDuration(duration: IntakeDuration): IntakeBranch {
  return duration === 'gte6w' ? 'chronic' : 'acute';
}

export function isSectionVisible(section: IntakeSection, answers: IntakeAnswers): boolean {
  return !section.visibleWhen || section.visibleWhen(answers);
}

export type SectionState = 'done' | 'current' | 'ready' | 'hidden';

/** Trạng thái từng mục trên bản đồ; "current" là mục đầu tiên chưa xong. */
export function sectionStates(
  config: IntakeBranchConfig,
  answers: IntakeAnswers,
  completed: string[],
): { section: IntakeSection; state: SectionState }[] {
  let currentAssigned = false;
  return config.sections.map((section) => {
    if (!isSectionVisible(section, answers)) return { section, state: 'hidden' };
    if (completed.includes(section.slug)) return { section, state: 'done' };
    if (!currentAssigned) {
      currentAssigned = true;
      return { section, state: 'current' };
    }
    return { section, state: 'ready' };
  });
}

/** Mục tiếp theo chưa xong (đang hiện), sau mục `afterSlug` nếu có. */
export function nextReadySection(
  config: IntakeBranchConfig,
  answers: IntakeAnswers,
  completed: string[],
  afterSlug?: string,
): IntakeSection | undefined {
  const start = afterSlug
    ? config.sections.findIndex((section) => section.slug === afterSlug) + 1
    : 0;
  return config.sections
    .slice(start)
    .find((section) => !completed.includes(section.slug) && isSectionVisible(section, answers));
}

export function parseImageAnswer(value: string | undefined): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((uri): uri is string => typeof uri === 'string') : [];
  } catch {
    return [];
  }
}
