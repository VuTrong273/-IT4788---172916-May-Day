import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { IntakeAnswers, IntakeBranch } from './intake-content';
import { intakeStorage } from './intake-storage';

type IntakeState = {
  branch: IntakeBranch | null;
  answers: IntakeAnswers;
  completed: string[];
  /** Bắt đầu một nhánh; đổi nhánh thì xoá câu trả lời của nhánh cũ. */
  start: (branch: IntakeBranch) => void;
  setAnswer: (id: string, value: string) => void;
  clearAnswer: (id: string) => void;
  complete: (slug: string) => void;
  reset: () => void;
};

// Mỗi thay đổi được lưu xuống máy ngay ("app lưu tự động"); chưa gửi máy chủ.
export const useIntakeStore = create<IntakeState>()(
  persist(
    (set) => ({
      branch: null,
      answers: {},
      completed: [],
      start: (branch) =>
        set((state) =>
          state.branch === branch ? state : { branch, answers: {}, completed: [] },
        ),
      setAnswer: (id, value) =>
        set((state) => ({ answers: { ...state.answers, [id]: value } })),
      clearAnswer: (id) =>
        set((state) => {
          const answers = { ...state.answers };
          delete answers[id];
          return { answers };
        }),
      complete: (slug) =>
        set((state) =>
          state.completed.includes(slug) ? state : { completed: [...state.completed, slug] },
        ),
      reset: () => set({ branch: null, answers: {}, completed: [] }),
    }),
    {
      name: 'mayday.intake.v1',
      storage: createJSONStorage(() => intakeStorage),
      partialize: ({ branch, answers, completed }) => ({ branch, answers, completed }),
    },
  ),
);

const subscribeHydration = (onChange: () => void) =>
  useIntakeStore.persist.onFinishHydration(onChange);
const hasHydrated = () => useIntakeStore.persist.hasHydrated();
// Bản web dựng sẵn HTML không có câu trả lời đã lưu: luôn coi là "chưa đọc xong"
// để HTML dựng sẵn và lần hiển thị đầu trên trình duyệt khớp nhau.
const notHydratedOnServer = () => false;

/** Đợi đọc xong bản lưu trên máy, để không ghi đè câu trả lời cũ bằng dữ liệu trống. */
export function useIntakeHydrated(): boolean {
  return useSyncExternalStore(subscribeHydration, hasHydrated, notHydratedOnServer);
}
