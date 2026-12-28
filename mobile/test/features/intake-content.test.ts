import { beforeEach, describe, expect, test } from '@jest/globals';

import {
  INTAKE_BRANCHES,
  branchForDuration,
  nextReadySection,
  parseImageAnswer,
  sectionStates,
  validateAcuteOnset,
} from '@/features/intake/intake-content';
import { useIntakeStore } from '@/features/intake/intake-store';

const mockValues = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => mockValues.get(key) ?? null,
    setItem: async (key: string, value: string) => { mockValues.set(key, value); },
    removeItem: async (key: string) => { mockValues.delete(key); },
  },
}));

const today = new Date(2026, 11, 28);
const chronic = INTAKE_BRANCHES.chronic;
const acute = INTAKE_BRANCHES.acute;

const stateOf = (slug: string, answers: Record<string, string>, completed: string[] = []) =>
  sectionStates(chronic, answers, completed).find((row) => row.section.slug === slug)?.state;

describe('intake branches', () => {
  test('maps the screening duration to the branch', () => {
    expect(branchForDuration('lt6w')).toBe('acute');
    expect(branchForDuration('gte6w')).toBe('chronic');
    expect(acute.sections).toHaveLength(9);
    expect(chronic.sections).toHaveLength(10);
  });

  test('every section has at least one question to fill in', () => {
    for (const section of [...acute.sections, ...chronic.sections]) {
      expect(section.questions.length).toBeGreaterThan(0);
    }
    expect(acute.mapHint).toMatch(/app lưu tự động/);
    expect(chronic.mapHint).toMatch(/app lưu tự động/);
  });
});

describe('A.1 onset validation', () => {
  test('requires a quick choice or a specific date', () => {
    expect(validateAcuteOnset({}, today)).not.toBeNull();
    expect(validateAcuteOnset({ A1_ONSET_RANGE: '2d' }, today)).toBeNull();
    expect(validateAcuteOnset({ A1_ONSET_DATE: '2026-12-20' }, today)).toBeNull();
  });

  test('rejects a date older than six weeks on the acute branch', () => {
    expect(validateAcuteOnset({ A1_ONSET_DATE: '2026-11-16' }, today)).toBeNull(); // 42 ngày
    expect(validateAcuteOnset({ A1_ONSET_DATE: '2026-11-15' }, today)).toMatch(/quá 6 tuần/);
  });
});

describe('section map', () => {
  test('B.3 and B.4 follow the B.2 manifestation answer', () => {
    expect(stateOf('b3', {})).toBe('ready');
    expect(stateOf('b4', {})).toBe('ready');
    expect(stateOf('b3', { B2_MANIFEST: 'angioedema' })).toBe('hidden');
    expect(stateOf('b4', { B2_MANIFEST: 'wheals' })).toBe('hidden');
    expect(stateOf('b3', { B2_MANIFEST: 'both' })).toBe('ready');
    expect(stateOf('b4', { B2_MANIFEST: 'both' })).toBe('ready');
  });

  test('marks the first unfinished section as current, the rest stay open', () => {
    expect(stateOf('b1', {})).toBe('current');
    expect(stateOf('b2', {})).toBe('ready');
    expect(stateOf('b1', {}, ['b1'])).toBe('done');
    expect(stateOf('b2', {}, ['b1'])).toBe('current');
    expect(stateOf('b9', {})).toBe('ready');
    expect(stateOf('b10', {})).toBe('ready');
  });

  test('walks through every visible section, then nothing once all are done', () => {
    expect(nextReadySection(chronic, {}, [])?.code).toBe('B.1');
    expect(nextReadySection(chronic, {}, ['b1'], 'b1')?.code).toBe('B.2');
    expect(nextReadySection(chronic, {}, ['b1', 'b2'])?.code).toBe('B.3');
    // Chỉ có sẩn phù thì bỏ qua B.4.
    expect(nextReadySection(chronic, { B2_MANIFEST: 'wheals' }, ['b1', 'b2', 'b3'])?.code).toBe('B.5');
    expect(nextReadySection(acute, {}, ['a1'])?.code).toBe('A.2');
    expect(nextReadySection(acute, {}, acute.sections.map((item) => item.slug))).toBeUndefined();
  });
});

describe('image answers', () => {
  test('reads a JSON list of photo URIs and ignores anything else', () => {
    expect(parseImageAnswer(undefined)).toEqual([]);
    expect(parseImageAnswer('not json')).toEqual([]);
    expect(parseImageAnswer('["file:///a.jpg","file:///b.jpg"]')).toEqual(['file:///a.jpg', 'file:///b.jpg']);
  });
});

describe('intake store', () => {
  beforeEach(() => useIntakeStore.getState().reset());

  test('keeps answers for the same branch and clears them when the branch changes', () => {
    const store = useIntakeStore.getState();
    store.start('chronic');
    store.setAnswer('B2_MANIFEST', 'both');
    store.complete('b2');
    useIntakeStore.getState().start('chronic');
    expect(useIntakeStore.getState().answers).toEqual({ B2_MANIFEST: 'both' });
    useIntakeStore.getState().start('acute');
    expect(useIntakeStore.getState()).toMatchObject({ branch: 'acute', answers: {}, completed: [] });
  });

  test('saves every change on the device automatically', async () => {
    useIntakeStore.getState().start('chronic');
    useIntakeStore.getState().setAnswer('B1_DESCRIPTION', 'Ngứa về đêm');
    await Promise.resolve();
    const saved = JSON.parse(mockValues.get('mayday.intake.v1') ?? '{}') as {
      state?: { branch?: string; answers?: Record<string, string> };
    };
    expect(saved.state).toMatchObject({ branch: 'chronic', answers: { B1_DESCRIPTION: 'Ngứa về đêm' } });
  });
});
