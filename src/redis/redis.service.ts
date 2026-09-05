import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from '@upstash/redis';

@Injectable()
export class RedisService implements OnModuleInit {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private isEnabled = false;

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    this.isEnabled = this.configService.get<string>('REDIS_ENABLED') === 'true';
    const url = this.configService.get<string>('UPSTASH_REDIS_REST_URL');
    const token = this.configService.get<string>('UPSTASH_REDIS_REST_TOKEN');

    if (this.isEnabled && url && token) {
      try {
        this.client = new Redis({ url, token });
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
    if (!this.client) return null;
    return await this.client.ping();
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.client) return null;
    try {
      return await this.client.get<T>(key);
    } catch (error) {
      this.logger.error(`Error getting key "${key}": ${error.message}`);
      return null;
    }
  }

  async set(key: string, value: any, ttlSeconds?: number): Promise<boolean> {
    if (!this.client) return false;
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
    if (!this.client) return false;
    try {
      await this.client.del(key);
      return true;
    } catch (error) {
      this.logger.error(`Error deleting key "${key}": ${error.message}`);
      return false;
    }
  }

  async exists(key: string): Promise<boolean> {
    if (!this.client) return false;
    try {
      const count = await this.client.exists(key);
      return count > 0;
    } catch (error) {
      this.logger.error(`Error checking key "${key}": ${error.message}`);
      return false;
    }
  }
}
