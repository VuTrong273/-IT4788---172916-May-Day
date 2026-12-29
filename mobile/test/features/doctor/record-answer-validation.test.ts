import { validateRecordAnswer } from '@/features/doctor/record-answer-validation';
import type { TemplateQuestion } from '@/features/doctor/medical-records-api';

const question = (type_question: string): TemplateQuestion => ({
  question_id: 'q1', question_text: 'Thông tin khám', type_question,
  placeholder: null, help_text: null, order: 1, is_required: 0,
  allow_image: 0, parent_question_id: null, show_if_answer: null,
  condition_rules: null, options: [],
});

describe('medical record answer validation', () => {
  it('accepts real dates and rejects rolled over calendar dates', () => {
    expect(validateRecordAnswer(question('date'), '2024-02-29')).toBeNull();
    expect(validateRecordAnswer(question('date'), '2027-02-29')).toContain('không tồn tại');
    expect(validateRecordAnswer(question('date'), '29/02/2028')).toContain('không hợp lệ');
  });

  it('permits planned follow-ups but not future events',()=>{
    expect(validateRecordAnswer(question('date'),'2099-05-01')).toContain('hiện tại');
    expect(validateRecordAnswer({...question('date'),question_text:'Ngày tái khám'},'2099-05-01')).toBeNull();
  });
  it('accepts finite decimal numbers and rejects malformed values', () => {
    expect(validateRecordAnswer(question('number'), '-0.25')).toBeNull();
    expect(validateRecordAnswer(question('number'), '1,2')).toContain('số hợp lệ');
    expect(validateRecordAnswer(question('number'), '1e999')).toContain('số hợp lệ');
  });
});
