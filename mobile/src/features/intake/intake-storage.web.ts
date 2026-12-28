import type { StateStorage } from 'zustand/middleware';

// Web dùng sessionStorage như cache offline (features/offline/cache.web.ts):
// tải lại trang vẫn còn, đóng tab thì xoá, tránh để dữ liệu sức khoẻ lại trên máy dùng chung.
export const intakeStorage: StateStorage = {
  getItem: (key) => {
    try {
      return window.sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      window.sessionStorage.setItem(key, value);
    } catch {
      // Hết dung lượng hoặc trình duyệt chặn: bỏ qua.
    }
  },
  removeItem: (key) => {
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      // Bỏ qua.
    }
  },
};
