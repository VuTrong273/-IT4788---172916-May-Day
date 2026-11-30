let showingCachedData = false;
const listeners = new Set<(cached: boolean) => void>();

export function reportOfflineCache(cached: boolean): void {
  if (showingCachedData === cached) return;
  showingCachedData = cached;
  for (const listener of listeners) listener(cached);
}

export function subscribeOfflineCache(listener: (cached: boolean) => void): () => void {
  listener(showingCachedData);
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
