import Storage from 'expo-sqlite/kv-store';

const STORAGE_KEY = 'mayday.serverAddress.v1';

export function readServerAddress(): string | null {
  try {
    return Storage.getItemSync(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeServerAddress(value: string): void {
  Storage.setItemSync(STORAGE_KEY, value);
}
