class MemoryCache {
  private store = new Map<string, { expiresAt: number; value: string }>();

  getJson<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return JSON.parse(entry.value) as T;
  }

  setJson(key: string, value: unknown, ttlSeconds: number): void {
    this.store.set(key, {
      expiresAt: Date.now() + ttlSeconds * 1000,
      value: JSON.stringify(value),
    });
  }

  deletePrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) this.store.delete(key);
    }
  }

  clear(): void {
    this.store.clear();
  }
}

export const cache = new MemoryCache();
