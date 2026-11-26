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

        CREATE TABLE IF NOT EXISTS nutrition_plans (
          nplan_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          cus_id UUID NOT NULL REFERENCES customers(cus_id) ON DELETE CASCADE,
          trn_id UUID NOT NULL REFERENCES trainers(trn_id) ON DELETE CASCADE,
          plan_name VARCHAR(150) NOT NULL,
          daily_calories INT NOT NULL,
          water_liters DECIMAL(3, 1) DEFAULT 2.5,
          meals JSONB,
          notes TEXT,
          status plan_status_enum NOT NULL DEFAULT 'ACTIVE',
          created_at TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
        );
        ALTER TABLE nutrition_plans DROP COLUMN IF EXISTS protein_percent;
        ALTER TABLE nutrition_plans DROP COLUMN IF EXISTS carb_percent;
        ALTER TABLE nutrition_plans DROP COLUMN IF EXISTS fat_percent;
        ALTER TABLE nutrition_plans DROP COLUMN IF EXISTS protein_grams;
        ALTER TABLE nutrition_plans DROP COLUMN IF EXISTS carb_grams;
        ALTER TABLE nutrition_plans DROP COLUMN IF EXISTS fat_grams;
        ALTER TABLE nutrition_plans DROP COLUMN IF EXISTS water_liters;
        ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
        ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS verify_method VARCHAR(50) DEFAULT 'QR_CODE';
        ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS completion_requested_at TIMESTAMPTZ;
        ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS reschedule_count INT DEFAULT 0;
        ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS customer_feedback TEXT;
        ALTER TABLE gym_reviews ADD COLUMN IF NOT EXISTS edit_count INT DEFAULT 0;
        ALTER TABLE gym_reviews ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6);
        ALTER TABLE gym_reviews ADD COLUMN IF NOT EXISTS cpkg_id UUID;
        ALTER TABLE trainer_reviews ADD COLUMN IF NOT EXISTS edit_count INT DEFAULT 0;
        ALTER TABLE trainer_reviews ADD COLUMN IF NOT EXISTS reply_edit_count INT NOT NULL DEFAULT 0;
        ALTER TABLE trainer_reviews ADD COLUMN IF NOT EXISTS reply_updated_at TIMESTAMPTZ(6);
        ALTER TABLE trainer_reviews ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6);
        ALTER TABLE trainer_reviews ADD COLUMN IF NOT EXISTS cpkg_id UUID;
        ALTER TABLE trainer_reviews ADD COLUMN IF NOT EXISTS pkg_id UUID;
        DO $$ BEGIN
          CREATE TYPE blog_status_enum AS ENUM ('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'ARCHIVED');
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;
        CREATE TABLE IF NOT EXISTS blogs (
          blog_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          title VARCHAR(200) NOT NULL,
          slug VARCHAR(255) NOT NULL UNIQUE,
          category VARCHAR(50) NOT NULL,
          summary VARCHAR(500),
          content TEXT NOT NULL,
          thumbnail_url VARCHAR(255),
          author_id UUID NOT NULL REFERENCES accounts(acc_id) ON DELETE CASCADE,
          status blog_status_enum NOT NULL DEFAULT 'DRAFT',
          is_deleted BOOLEAN NOT NULL DEFAULT false,
          deleted_at TIMESTAMPTZ(6),
          deleted_by UUID REFERENCES accounts(acc_id),
          created_at TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_blogs_status ON blogs(status, is_deleted);
        CREATE TABLE IF NOT EXISTS plan_milestone_reviews (
          review_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          plan_id UUID NOT NULL REFERENCES workout_plans(plan_id) ON DELETE CASCADE,
          cus_id UUID NOT NULL REFERENCES customers(cus_id) ON DELETE CASCADE,
          trn_id UUID NOT NULL REFERENCES trainers(trn_id) ON DELETE CASCADE,
          milestone_title VARCHAR(150) NOT NULL,
          milestone_phase VARCHAR(50) NOT NULL DEFAULT 'MID_TERM',
          baseline_metrics JSONB,
          current_metrics JSONB,
          trainer_notes TEXT,
          next_phase_goals TEXT,
          created_at TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
        );
        ALTER TABLE plan_milestone_reviews DROP COLUMN IF EXISTS achievement_score;
        ALTER TABLE plan_milestone_reviews DROP COLUMN IF EXISTS status;
        ALTER TABLE plan_milestone_reviews DROP COLUMN IF EXISTS awarded_badges;
        CREATE INDEX IF NOT EXISTS idx_plan_milestones_plan ON plan_milestone_reviews(plan_id);
        CREATE INDEX IF NOT EXISTS idx_plan_milestones_cus ON plan_milestone_reviews(cus_id);

        DO $$ BEGIN
          CREATE TYPE plateau_alert_status_enum AS ENUM ('ACTIVE', 'ACKNOWLEDGED', 'RESOLVED', 'DISMISSED');
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;

        CREATE TABLE IF NOT EXISTS plateau_alerts (
          alert_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          customer_id UUID NOT NULL REFERENCES customers(cus_id) ON DELETE CASCADE,
          trainer_id UUID REFERENCES trainers(trn_id) ON DELETE SET NULL,
          exercise_id UUID NOT NULL REFERENCES exercises(exercise_id) ON DELETE CASCADE,
          triggered_at TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
          consecutive_weeks INT NOT NULL DEFAULT 3,
          avg_rpe DECIMAL(4, 2),
          alert_status plateau_alert_status_enum NOT NULL DEFAULT 'ACTIVE',
          adjustment_note TEXT,
          resolved_at TIMESTAMPTZ(6),
          stagnant_volume DECIMAL(10, 2),
          estimated_1rm DECIMAL(6, 2)
        );
        CREATE INDEX IF NOT EXISTS idx_plateau_alerts_customer ON plateau_alerts(customer_id);
        CREATE INDEX IF NOT EXISTS idx_plateau_alerts_trainer ON plateau_alerts(trainer_id);
        CREATE INDEX IF NOT EXISTS idx_plateau_alerts_status ON plateau_alerts(alert_status);
        CREATE TABLE IF NOT EXISTS fcm_tokens (
          token_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          acc_id UUID NOT NULL REFERENCES accounts(acc_id) ON DELETE CASCADE,
          token TEXT NOT NULL UNIQUE,
          device_info VARCHAR(255),
          created_at TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_fcm_tokens_acc_id ON fcm_tokens(acc_id);


      `);
    } catch (error: any) {
      this.logger.error(
        `Failed to connect to database: ${error?.message || error}`,
      );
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
