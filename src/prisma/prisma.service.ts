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
      const host = configService.get<string>('DB_HOST', 'localhost');
      const port = configService.get<number>('DB_PORT', 5432);
      const user = configService.get<string>('DB_USER', 'postgres');
      const password = configService.get<string>('DB_PASS', 'admin123');
      const database = configService.get<string>('DB_NAME', 'omnigym_db');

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
