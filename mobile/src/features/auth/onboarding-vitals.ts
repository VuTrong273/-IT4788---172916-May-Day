import * as SecureStore from 'expo-secure-store';

export async function saveOnboardingVitals(userId: number, heightCm: string, weightKg: string): Promise<void> {
  await SecureStore.setItemAsync(
    `mayday_vitals_${userId}`,
    JSON.stringify({ heightCm: heightCm.trim(), weightKg: weightKg.trim() }),
  );
}

const PENDING_HIS_KEY = 'mayday_pending_his';

export async function savePendingHisCode(hisCode: string): Promise<void> {
  await SecureStore.setItemAsync(PENDING_HIS_KEY, hisCode.trim());
}

export async function clearPendingHisCode(): Promise<void> {
  await SecureStore.deleteItemAsync(PENDING_HIS_KEY);
}

export async function attachPendingHisCode(userId: number): Promise<void> {
  const hisCode = await SecureStore.getItemAsync(PENDING_HIS_KEY);
  if (!hisCode) return;
  await SecureStore.setItemAsync(`mayday_his_${userId}`, hisCode);
  await SecureStore.deleteItemAsync(PENDING_HIS_KEY);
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
  await SecureStore.setItemAsync(`mayday_first_intake_answers_${userId}`, JSON.stringify(answers));
}
