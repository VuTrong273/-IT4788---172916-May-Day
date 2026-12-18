import * as SecureStore from 'expo-secure-store';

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

export async function saveSession(session: Session): Promise<void> {
  if (!parseSession(JSON.stringify(session))) throw new InvalidSessionError();
  try {
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
    await SecureStore.setItemAsync(LOGIN_HISTORY_KEY, '1').catch(() => undefined);
  } catch {
    throw new SessionStorageError('write', 'native');
  }
}

export async function hasLoggedInBefore(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(LOGIN_HISTORY_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function markFirstIntakePending(userId: number): Promise<void> {
  await SecureStore.setItemAsync(firstIntakeKey(userId), 'pending');
}

export async function isFirstIntakePending(userId: number): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(firstIntakeKey(userId))) === 'pending';
  } catch {
    return false;
  }
}

export async function completeFirstIntake(userId: number): Promise<void> {
  await SecureStore.setItemAsync(firstIntakeKey(userId), 'complete');
}

export async function getSession(): Promise<Session | null> {
  let stored: string | null;
  try {
    stored = await SecureStore.getItemAsync(SESSION_KEY);
  } catch {
    throw new SessionStorageError('read', 'native');
  }
  const session = parseSession(stored);
  if (stored && !session) {
    await clearSession();
  }
  return session;
}

export async function clearSession(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  } catch {
    throw new SessionStorageError('clear', 'native');
  }
}
