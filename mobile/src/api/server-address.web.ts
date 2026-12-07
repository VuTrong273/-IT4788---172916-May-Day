const STORAGE_KEY = 'mayday.serverAddress.v1';

export function readServerAddress(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeServerAddress(value: string): void {
  window.localStorage.setItem(STORAGE_KEY, value);
}
