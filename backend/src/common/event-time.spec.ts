import { describe, expect, it } from 'vitest';
import { assertOnset, pastTimestamp, reversedInterval, vietnamDay } from './event-time.js';

describe('clinical event time', () => {
  it('rejects invalid dates and future events independently of the picker', () => {
    expect(() => pastTimestamp('2026-02-29T12:00:00Z')).toThrow();
    expect(() => pastTimestamp(new Date(Date.now()+60000).toISOString())).toThrow();
    expect(pastTimestamp(null)).toBeNull();
    expect(pastTimestamp('2024-02-29T07:00')).toBe('2024-02-29T00:00:00.000Z');
    expect(vietnamDay(Date.parse('2024-02-29T17:00Z'))).toBe('2024-03-01');
  });
  it('allows equal times but rejects events before onset', () => {
    const onset = new Date('2024-02-29T00:00Z');
    expect(()=>assertOnset('2024-02-29T06:59+07:00',onset)).toThrow();
    expect(()=>assertOnset('2024-02-29T07:00+07:00',onset)).not.toThrow();
    expect(reversedInterval([
      {question_id:'start', question_text:'Ngày bắt đầu',answer_text:'2024-01-03'},
      {question_id:'end', question_text:'Ngày kết thúc',answer_text:'2024-01-02'},
    ])).toBe('end');
  });
});
