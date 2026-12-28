import Storage from 'expo-sqlite/kv-store';
import type { StateStorage } from 'zustand/middleware';

// Cùng kho lưu với cache offline (features/offline/cache.ts). Lỗi lưu không
// được làm hỏng màn khai báo: mất bản lưu thì bệnh nhân chỉ phải điền lại.
export const intakeStorage: StateStorage = {
  getItem: (key) => Storage.getItem(key).catch(() => null),
  setItem: (key, value) => Storage.setItem(key, value).catch(() => undefined),
  removeItem: (key) => Storage.removeItem(key).catch(() => undefined),
};
