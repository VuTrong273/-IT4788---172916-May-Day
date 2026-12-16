import { describe, expect, it } from 'vitest';
import { RED_FLAG_CONTENT } from './red-flag.content.js';
import { RedFlagService } from './red-flag.service.js';

const service = new RedFlagService();
const evaluate = (body: unknown) =>
  service.evaluate(body).data as { matched: string[] };

describe('Red flag screening', () => {
  it('returns the four screening questions and emergency number', () => {
    const { code } = service.config();
    const data = service.config().data as typeof RED_FLAG_CONTENT;
    expect(code).toBe('1000');
    expect(data.questions.map((q) => q.code)).toEqual([
      'DYSPNEA',
      'SYNCOPE',
      'ANGIOEDEMA',
      'GI',
    ]);
    expect(data.emergency_number).toBe('115');
  });

  it('clears the patient when no sign is selected', () => {
    expect(service.evaluate({ answers: [] }).data).toMatchObject({
      result: 'clear',
      matched: [],
      next_step: 'signup',
    });
  });

  it('raises a red flag when at least one sign is selected', () => {
    expect(service.evaluate({ answers: ['ANGIOEDEMA'] }).data).toMatchObject({
      result: 'red_flag',
      matched: ['ANGIOEDEMA'],
      next_step: 'emergency',
    });
  });

  it('ignores duplicate codes', () => {
    expect(evaluate({ answers: ['GI', 'GI', 'DYSPNEA'] }).matched).toEqual([
      'GI',
      'DYSPNEA',
    ]);
  });

  it('rejects malformed input', () => {
    const codeOf = (body: unknown) => {
      try {
        service.evaluate(body);
      } catch (error) {
        return (error as { getResponse(): { code: string } }).getResponse()
          .code;
      }
    };
    expect(codeOf(undefined)).toBe('2007');
    expect(codeOf({})).toBe('2001');
    expect(codeOf({ answers: 'GI' })).toBe('2002');
    expect(codeOf({ answers: [1] })).toBe('2002');
    expect(codeOf({ answers: ['FEVER'] })).toBe('2003');
    expect(codeOf({ answers: Array(5).fill('GI') })).toBe('2003');
  });
});
