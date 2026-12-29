import { scheduledDate, today } from '../event-time';
import type { TemplateQuestion } from './medical-records-api';

export function validateRecordAnswer(question: TemplateQuestion, value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  if (question.type_question === 'number') {
    if (!/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(text) || !Number.isFinite(Number(text))) {
      return `Giá trị của "${question.question_text}" phải là một số hợp lệ.`;
    }
  }
  if (question.type_question === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      return `Ngày của "${question.question_text}" không hợp lệ.`;
    }
    const date = new Date(`${text}T00:00:00Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) {
      return `Ngày của "${question.question_text}" không tồn tại.`;
    }
    if (!scheduledDate(question.question_text) && text > today()) return 'Ngày ghi nhận không được vượt quá ngày hiện tại.';
  }
  return null;
}
