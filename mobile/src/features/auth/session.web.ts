import {
  InvalidSessionError,
  parseSession,
  SESSION_KEY,
  SessionStorageError,
  type Session,
} from './session.shared';

const LOGIN_HISTORY_KEY = 'mayday_has_logged_in_before';
const firstIntakeKey = (userId: number) => `mayday_first_intake_${userId}`;

export type { Session } from './session.shared';

function getWebStorage(
  operation: 'read' | 'write' | 'clear',
): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    throw new SessionStorageError(operation, 'web');
  }
}

export async function saveSession(session: Session): Promise<void> {
  if (!parseSession(JSON.stringify(session))) throw new InvalidSessionError();
  const storage = getWebStorage('write');
  if (!storage) throw new SessionStorageError('write', 'web');
  try {
    storage.setItem(SESSION_KEY, JSON.stringify(session));
    try { window.localStorage.setItem(LOGIN_HISTORY_KEY, '1'); } catch { /* optional device history */ }
  } catch {
    throw new SessionStorageError('write', 'web');
  }
}

export async function hasLoggedInBefore(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(LOGIN_HISTORY_KEY) === '1';
  } catch {
    return false;
  }
}

export async function markFirstIntakePending(userId: number): Promise<void> {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(firstIntakeKey(userId), 'pending');
}

export async function isFirstIntakePending(userId: number): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(firstIntakeKey(userId)) === 'pending';
  } catch {
    return false;
  }
}

export async function completeFirstIntake(userId: number): Promise<void> {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(firstIntakeKey(userId), 'complete');
}

export async function getSession(): Promise<Session | null> {
  const storage = getWebStorage('read');
  if (!storage) return null;

  let stored: string | null;
  try {
    stored = storage.getItem(SESSION_KEY);
  } catch {
    throw new SessionStorageError('read', 'web');
  }
  const session = parseSession(stored);
  if (stored && !session) {
    try {
      storage.removeItem(SESSION_KEY);
    } catch {
      throw new SessionStorageError('clear', 'web');
    }
  }
  return session;
}

export async function clearSession(): Promise<void> {
  const storage = getWebStorage('clear');
  if (!storage) return;
  try {
    storage.removeItem(SESSION_KEY);
  } catch {
    throw new SessionStorageError('clear', 'web');
  }
}
