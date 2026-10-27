import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);
  private pool: Pool;

  constructor(private configService: ConfigService) {
    const connectionString = configService.get<string>('DATABASE_URL');

    let pool: Pool;
    if (connectionString) {
      pool = new Pool({
        connectionString,
        ssl: connectionString.includes('supabase.com')
          ? { rejectUnauthorized: false }
          : undefined,
      });
    } else {
      const host = configService.get<string>('DB_HOST');
      const port = configService.get<number>('DB_PORT', 5432);
      const user = configService.get<string>('DB_USER');
      const password = configService.get<string>('DB_PASS');
      const database = configService.get<string>('DB_NAME');

      if (!host || !user || !database) {
        throw new Error(
          'Database configuration missing: DATABASE_URL or (DB_HOST, DB_USER, DB_NAME, DB_PASS) must be set in environment variables.',
        );
      }

      pool = new Pool({
        host,
        port,
        user,
        password,
        database,
      });
    }

    const adapter = new PrismaPg(pool);
    super({ adapter });
    this.pool = pool;
  }

  async onModuleInit() {
    try {
      await this.$connect();
      this.logger.log('✅ Connected to database via Prisma successfully!');
      // Tự động bảo đảm cột lock_reason tồn tại trong bảng accounts
      await this.$executeRawUnsafe(
        'ALTER TABLE accounts ADD COLUMN IF NOT EXISTS lock_reason VARCHAR(255);',
      );
      // Tự động bảo đảm các cột gender, dob, hometown tồn tại trong bảng staff
      await this.$executeRawUnsafe(`
        ALTER TABLE staff ADD COLUMN IF NOT EXISTS gender gender_enum;
        ALTER TABLE staff ADD COLUMN IF NOT EXISTS dob DATE;
        ALTER TABLE staff ADD COLUMN IF NOT EXISTS hometown VARCHAR(255);
        ALTER TABLE workout_plans ADD COLUMN IF NOT EXISTS version INT DEFAULT 1;
        ALTER TABLE workout_plans ADD COLUMN IF NOT EXISTS is_ai_generated BOOLEAN DEFAULT false;
        ALTER TABLE workout_plans ADD COLUMN IF NOT EXISTS plan_type VARCHAR(50) DEFAULT 'TEMPLATE';
        ALTER TABLE workout_plan_details ADD COLUMN IF NOT EXISTS set_details JSONB;

        DO $$ BEGIN
          CREATE TYPE "NotificationType" AS ENUM (
            'SCHEDULE_NEW',
            'SCHEDULE_REMINDER',
            'RESCHEDULE_REQUEST',
            'PLATEAU_ALERT',
            'PAYMENT_SUCCESS',
            'SYSTEM'
          );
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;

        CREATE TABLE IF NOT EXISTS notifications (
          notif_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          acc_id UUID NOT NULL REFERENCES accounts(acc_id) ON DELETE CASCADE,
          title VARCHAR(150) NOT NULL,
          content TEXT NOT NULL,
          type "NotificationType" NOT NULL DEFAULT 'SYSTEM',
          link_url VARCHAR(255),
          is_read BOOLEAN NOT NULL DEFAULT false,
          read_at TIMESTAMPTZ(6),
          created_at TIMESTAMPTZ(6) NOT NULL DEFAULT now()
        );

        CREATE INDEX IF NOT EXISTS idx_notifications_acc_id ON notifications(acc_id);
        CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
      `);
    } catch (error) {
      this.logger.error(`❌ Failed to connect to database: ${error.message}`);
      throw error;
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    if (this.pool) {
      await this.pool.end();
      this.logger.log('Disconnected from database.');
    }
  }
}
