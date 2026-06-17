type Entry<T> = {
  value: T;
  expiresAt: number;
};

export type CacheStats = {
  hits: number;
  misses: number;
  size: number;
};

export class TtlCache<T> {
  private store = new Map<string, Entry<T>>();
  private hits = 0;
  private misses = 0;

  constructor(private readonly defaultTtlMs: number) {}

  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (entry && Date.now() <= entry.expiresAt) {
      this.hits++;
      return entry.value;
    }
    if (entry) this.store.delete(key);
    this.misses++;
    return undefined;
  }

  set(key: string, value: T, ttlMs?: number): void {
    const expiresAt = Date.now() + (ttlMs ?? this.defaultTtlMs);
    this.store.set(key, { value, expiresAt });
  }

  async wrap(key: string, loader: () => Promise<T>, ttlMs?: number): Promise<T> {
    const cached = this.get(key);
    if (cached !== undefined) return cached;
    const value = await loader();
    this.set(key, value, ttlMs);
    return value;
  }

  stats(): CacheStats {
    return { hits: this.hits, misses: this.misses, size: this.store.size };
  }

  clear(): void {
    this.store.clear();
  }
}

export function geoCacheKey(lat: number, lon: number, precision = 2): string {
  const f = Math.pow(10, precision);
  return `${Math.round(lat * f) / f},${Math.round(lon * f) / f}`;
}
