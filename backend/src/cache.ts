import { Redis } from "ioredis";
import { config } from "./config.js";

class CacheStore {
  private memory = new Map<string, { expiresAt: number; value: string }>();
  private redis: Redis | null = null;
  private initialized = false;

  private getRedis(): Redis | null {
    if (this.initialized) return this.redis;
    this.initialized = true;
    if (!config.redisUrl) return null;
    try {
      const client = new Redis(config.redisUrl, {
        connectTimeout: 1500,
        maxRetriesPerRequest: 1,
        lazyConnect: true,
      });
      client.on("error", () => {
        this.redis = null;
      });
      client.connect().catch(() => {
        this.redis = null;
      });
      this.redis = client;
    } catch {
      this.redis = null;
    }
    return this.redis;
  }

  async getJson<T>(key: string): Promise<T | null> {
    const r = this.getRedis();
    if (r && r.status === "ready") {
      try {
        const raw = await r.get(key);
        return raw ? (JSON.parse(raw) as T) : null;
      } catch {
        // fallback to memory
      }
    }
    const entry = this.memory.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.memory.delete(key);
      return null;
    }
    return JSON.parse(entry.value) as T;
  }

  async setJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    const raw = JSON.stringify(value);
    const r = this.getRedis();
    if (r && r.status === "ready") {
      try {
        await r.set(key, raw, "EX", ttlSeconds);
        return;
      } catch {
        // fallback to memory
      }
    }
    this.memory.set(key, { expiresAt: Date.now() + ttlSeconds * 1000, value: raw });
  }

  async deletePrefix(prefix: string): Promise<void> {
    const r = this.getRedis();
    if (r && r.status === "ready") {
      try {
        const keys = await r.keys(`${prefix}*`);
        if (keys.length > 0) await r.del(...keys);
      } catch {
        // ignore
      }
    }
    for (const key of this.memory.keys()) {
      if (key.startsWith(prefix)) this.memory.delete(key);
    }
  }

  clearMemory(): void {
    this.memory.clear();
  }
}

export const cache = new CacheStore();
