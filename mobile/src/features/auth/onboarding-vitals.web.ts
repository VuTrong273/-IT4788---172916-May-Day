export async function saveOnboardingVitals(userId: number, heightCm: string, weightKg: string): Promise<void> {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    `mayday_vitals_${userId}`,
    JSON.stringify({ heightCm: heightCm.trim(), weightKg: weightKg.trim() }),
  );
}

const PENDING_HIS_KEY = 'mayday_pending_his';

export async function savePendingHisCode(hisCode: string): Promise<void> {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(PENDING_HIS_KEY, hisCode.trim());
}

export async function clearPendingHisCode(): Promise<void> {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(PENDING_HIS_KEY);
}

export async function attachPendingHisCode(userId: number): Promise<void> {
  if (typeof window === 'undefined') return;
  const hisCode = window.sessionStorage.getItem(PENDING_HIS_KEY);
  if (!hisCode) return;
  window.localStorage.setItem(`mayday_his_${userId}`, hisCode);
  window.sessionStorage.removeItem(PENDING_HIS_KEY);
}

export type FirstIntakeAnswers = {
  lesion: string | null;
  duration: string | null;
  appearance: string | null;
  comparison: string | null;
  food: string;
  medicine: string;
  bite: string;
  other: string;
  priorReaction: string | null;
  photoCount: number;
};

export async function saveFirstIntakeAnswers(userId: number, answers: FirstIntakeAnswers): Promise<void> {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(`mayday_first_intake_answers_${userId}`, JSON.stringify(answers));
}
