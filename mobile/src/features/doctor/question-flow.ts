import type { AnswerInput, TemplateQuestion } from './medical-records-api';

export function visibleQuestions(questions: TemplateQuestion[], answers: AnswerInput[]) {
  const byId = new Map(questions.map(q => [q.question_id, q]));
  const byQuestion = new Map(answers.map(a => [a.question_id, a]));
  const visible = new Set<string>();
  const checked = new Set<string>();
  function applies(q: TemplateQuestion): boolean {
    if (checked.has(q.question_id)) return visible.has(q.question_id);
    checked.add(q.question_id);
    if (q.parent_question_id && q.show_if_answer) {
      const parent = byId.get(q.parent_question_id);
      const rule = typeof q.show_if_answer === 'string' ? JSON.parse(q.show_if_answer) : q.show_if_answer;
      const allowed = rule?.[q.parent_question_id];
      if (!parent || !Array.isArray(allowed)) throw new Error('Điều kiện hiển thị câu hỏi không hợp lệ.');
      const answer = byQuestion.get(parent.question_id);
      if (!applies(parent) || !answer) return false;
      const values = [answer.answer_text, parent.options.find(o => o.id === answer.question_option_id)?.option_value,
        ...(Array.isArray(answer.answer_value) ? answer.answer_value : [answer.answer_value])];
      if (!values.some(v => typeof v === 'string' && allowed.includes(v))) return false;
    }
    visible.add(q.question_id);
    return true;
  }
  questions.forEach(applies);
  return visible;
}
