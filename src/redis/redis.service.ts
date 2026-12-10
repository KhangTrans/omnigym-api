import { randomUUID } from 'node:crypto';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from '@upstash/redis';

type LiveTimerState = { sessionId: string; revision?: string };

const UPDATE_LIVE_TIMER = `
local raw = redis.call('GET', KEYS[1])
if raw then
  local current = cjson.decode(raw)
  if current.sessionId ~= ARGV[1] or (current.revision or '') ~= ARGV[2] then
    return 0
  end
elseif ARGV[1] ~= '' then
  return 0
end
if ARGV[3] == '' then
  redis.call('DEL', KEYS[1], KEYS[2])
else
  redis.call('SET', KEYS[1], ARGV[3], 'EX', ARGV[4])
  redis.call('SET', KEYS[2], ARGV[3], 'EX', ARGV[4])
end
return 1
`;

@Injectable()
export class RedisService implements OnModuleInit {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private liveTimerClient: Redis | null = null;
  private isEnabled = false;
  private readonly memoryStore = new Map<
    string,
    { value: any; expiresAt?: number }
  >();

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    this.isEnabled = this.configService.get<string>('REDIS_ENABLED') === 'true';
    const url = this.configService.get<string>('UPSTASH_REDIS_REST_URL');
    const token = this.configService.get<string>('UPSTASH_REDIS_REST_TOKEN');

    if (this.isEnabled && url && token) {
      try {
        this.client = new Redis({ url, token });
        // Retrying an uncertain write could apply the same toggle twice.
        this.liveTimerClient = new Redis({
          url,
          token,
          retry: false,
          signal: () => AbortSignal.timeout(1500),
        });
        const pong = await this.client.ping();
        this.logger.log(
          `✅ Connected to Upstash Redis successfully! Ping response: ${pong}`,
        );
      } catch (error) {
        this.logger.error(
          `❌ Failed to connect to Upstash Redis: ${error.message}`,
        );
      }
    } else {
      this.logger.warn('⚠️ Redis is disabled or missing UPSTASH credentials.');
    }
  }

  async ping(): Promise<string | null> {
    if (!this.client) return 'PONG_IN_MEMORY';
    return await this.client.ping();
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.client) {
      const item = this.memoryStore.get(key);
      if (!item) return null;
      if (item.expiresAt && Date.now() > item.expiresAt) {
        this.memoryStore.delete(key);
        return null;
      }
      return item.value as T;
    }
    try {
      return await this.client.get<T>(key);
    } catch (error) {
      this.logger.error(`Error getting key "${key}": ${error.message}`);
      return null;
    }
  }

  async set(key: string, value: any, ttlSeconds?: number): Promise<boolean> {
    if (!this.client) {
      const expiresAt =
        ttlSeconds && ttlSeconds > 0
          ? Date.now() + ttlSeconds * 1000
          : undefined;
      this.memoryStore.set(key, { value, expiresAt });
      return true;
    }
    try {
      if (ttlSeconds && ttlSeconds > 0) {
        await this.client.set(key, value, { ex: ttlSeconds });
      } else {
        await this.client.set(key, value);
      }
      return true;
    } catch (error) {
      this.logger.error(`Error setting key "${key}": ${error.message}`);
      return false;
    }
  }

  async del(key: string): Promise<boolean> {
    if (!this.client) {
      return this.memoryStore.delete(key);
    }
    try {
      await this.client.del(key);
      return true;
    } catch (error) {
      this.logger.error(`Error deleting key "${key}": ${error.message}`);
      return false;
    }
  }

  /**
   * The trainer key owns the live timer. Change it and the session lookup
   * together, retrying if another worker changed the timer in the meantime.
   * Returning undefined from change means that no write is needed.
   */
  async updateLiveTimer<T extends LiveTimerState>(
    trainerKey: string,
    instanceKey: string,
    ttlSeconds: number,
    change: (current: T | null) => T | null | undefined,
  ): Promise<T | null> {
    const client = this.liveTimerClient;
    if (!client) {
      const item = this.memoryStore.get(trainerKey);
      const current =
        item && (!item.expiresAt || item.expiresAt > Date.now())
          ? (item.value as T)
          : null;
      const next = change(current);
      if (next === undefined) return current;
      if (next === null) {
        this.memoryStore.delete(trainerKey);
        this.memoryStore.delete(instanceKey);
      } else {
        const value = { ...next, revision: randomUUID() };
        const record = { value, expiresAt: Date.now() + ttlSeconds * 1000 };
        this.memoryStore.set(trainerKey, record);
        this.memoryStore.set(instanceKey, record);
      }
      return next;
    }

    for (let attempt = 0; attempt < 4; attempt++) {
      const current = await client.get<T>(trainerKey);
      const next = change(current);
      if (next === undefined) return current;
      const updated = await client.eval(
        UPDATE_LIVE_TIMER,
        [trainerKey, instanceKey],
        [
          current?.sessionId ?? '',
          current?.revision ?? '',
          next ? JSON.stringify({ ...next, revision: randomUUID() }) : '',
          ttlSeconds,
        ],
      );
      if (updated === 1) return next;
    }
    throw new Error('Live timer changed concurrently. Retry the request.');
  }

  async exists(key: string): Promise<boolean> {
    if (!this.client) {
      const item = this.memoryStore.get(key);
      if (!item) return false;
      if (item.expiresAt && Date.now() > item.expiresAt) {
        this.memoryStore.delete(key);
        return false;
      }
      return true;
    }
    try {
      const count = await this.client.exists(key);
      return count > 0;
    } catch (error) {
      this.logger.error(`Error checking key "${key}": ${error.message}`);
      return false;
    }
  }
}
