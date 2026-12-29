export function vietnamDate(date = new Date()) {
  return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
}

export function onsetDateError(questionId: string, date?: string | null) {
  if (!questionId.endsWith('_ONSET') || !date) return null;
  const parsed = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date)
    return 'Ngày khởi phát không hợp lệ. Vui lòng nhập theo dạng YYYY-MM-DD.';
  return date > vietnamDate() ? 'Ngày bắt đầu triệu chứng không được sau hôm nay.' : null;
}
