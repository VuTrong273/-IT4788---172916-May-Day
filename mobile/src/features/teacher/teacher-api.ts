import * as SecureStore from 'expo-secure-store';

export type TeacherUser = {
  user_id: number;
  person_id: number;
  full_name: string;
  phone_number: string;
  role_name: string;
};
export type TeacherSession = { accessToken: string; refreshToken?: string; user: TeacherUser };

const sessionKey = 'mayday.teacher.session';
const baseUrl = (process.env.EXPO_PUBLIC_TEACHER_API_URL || 'http://160.191.46.107:8090/api/v1').replace(/\/$/, '');

type Envelope<T> = { code: string; message?: string; data?: T };

export async function teacherRequest<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  const payload = await response.json() as Envelope<T>;
  if (!response.ok || payload.code !== '1000') {
    throw new Error(payload.message || `API thầy trả HTTP ${response.status}`);
  }
  return payload.data as T;
}

export async function getTeacherSession(): Promise<TeacherSession | null> {
  try {
    const stored = await SecureStore.getItemAsync(sessionKey);
    if (!stored) return null;
    const session = JSON.parse(stored) as TeacherSession;
    return session.accessToken && session.user?.user_id ? session : null;
  } catch { return null; }
}

export async function saveTeacherSession(session: TeacherSession): Promise<void> {
  await SecureStore.setItemAsync(sessionKey, JSON.stringify(session));
}

export async function clearTeacherSession(): Promise<void> {
  await SecureStore.deleteItemAsync(sessionKey);
}

export async function loginTeacher(identifier: string, password: string): Promise<TeacherSession> {
  const data = await teacherRequest<{
    access_token: string;
    refresh_token?: string;
    user: TeacherUser;
  }>('/auth/login', {
    method: 'POST', body: JSON.stringify({ login_identifier: identifier, password }),
  });
  if (!data?.access_token || !data.user?.user_id) throw new Error('Phản hồi đăng nhập của API thầy không hợp lệ.');
  return { accessToken: data.access_token, refreshToken: data.refresh_token, user: data.user };
}

export async function logoutTeacher(session: TeacherSession): Promise<void> {
  await teacherRequest('/auth/logout', {
    method: 'POST', body: JSON.stringify({ refresh_token: session.refreshToken ?? null }),
  }, session.accessToken);
}
