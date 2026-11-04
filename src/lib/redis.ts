import Redis from "ioredis";

// In-memory fallback if Redis server is unreachable
class InMemoryStore {
  private kv = new Map<string, string>();
  private sets = new Map<string, Set<string>>();
  private hashes = new Map<string, Map<string, string>>();

  async get(key: string): Promise<string | null> {
    return this.kv.get(key) ?? null;
  }

  async set(key: string, value: string, mode?: string, duration?: number): Promise<"OK"> {
    this.kv.set(key, value);
    if (mode === "EX" && duration) {
      setTimeout(() => this.kv.delete(key), duration * 1000);
    }
    return "OK";
  }

  async del(key: string): Promise<number> {
    const deleted = this.kv.delete(key) ? 1 : 0;
    this.sets.delete(key);
    this.hashes.delete(key);
    return deleted;
  }

  async sadd(key: string, ...members: string[]): Promise<number> {
    let set = this.sets.get(key);
    if (!set) {
      set = new Set<string>();
      this.sets.set(key, set);
    }
    let added = 0;
    for (const m of members) {
      if (!set.has(m)) {
        set.add(m);
        added++;
      }
    }
    return added;
  }

  async srem(key: string, ...members: string[]): Promise<number> {
    const set = this.sets.get(key);
    if (!set) return 0;
    let removed = 0;
    for (const m of members) {
      if (set.delete(m)) removed++;
    }
    return removed;
  }

  async smembers(key: string): Promise<string[]> {
    const set = this.sets.get(key);
    return set ? Array.from(set) : [];
  }

  async scard(key: string): Promise<number> {
    const set = this.sets.get(key);
    return set ? set.size : 0;
  }

  async hset(key: string, field: string, value: string): Promise<number> {
    let hash = this.hashes.get(key);
    if (!hash) {
      hash = new Map<string, string>();
      this.hashes.set(key, hash);
    }
    const isNew = !hash.has(field);
    hash.set(field, value);
    return isNew ? 1 : 0;
  }

  async hget(key: string, field: string): Promise<string | null> {
    const hash = this.hashes.get(key);
    return hash?.get(field) ?? null;
  }

  async hgetall(key: string): Promise<Record<string, string>> {
    const hash = this.hashes.get(key);
    if (!hash) return {};
    const res: Record<string, string> = {};
    hash.forEach((val, f) => {
      res[f] = val;
    });
    return res;
  }

  async hdel(key: string, ...fields: string[]): Promise<number> {
    const hash = this.hashes.get(key);
    if (!hash) return 0;
    let removed = 0;
    for (const f of fields) {
      if (hash.delete(f)) removed++;
    }
    return removed;
  }

  async expire(key: string, seconds: number): Promise<number> {
    setTimeout(() => {
      this.kv.delete(key);
      this.sets.delete(key);
      this.hashes.delete(key);
    }, seconds * 1000);
    return 1;
  }
}

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

let redisClient: any;
let isUsingFallback = false;

try {
  const client = new Redis(redisUrl, {
    maxRetriesPerRequest: 1,
    retryStrategy: () => null, // Don't hang if local redis is not running
    connectTimeout: 1000,
  });

  client.on("error", (err) => {
    if (!isUsingFallback) {
      console.warn("⚠️ Redis not reachable at", redisUrl, "- falling back to resilient in-memory store.");
      isUsingFallback = true;
    }
  });

  redisClient = client;
} catch (e) {
  console.warn("⚠️ Failed to initialize Redis client, using in-memory store.");
  redisClient = new InMemoryStore();
  isUsingFallback = true;
}

export const getRedis = () => {
  if (isUsingFallback || !redisClient || redisClient.status === "end" || redisClient.status === "wait") {
    if (!global._inMemoryRedis) {
      global._inMemoryRedis = new InMemoryStore();
    }
    return global._inMemoryRedis;
  }
  return redisClient;
};

declare global {
  var _inMemoryRedis: InMemoryStore | undefined;
}

