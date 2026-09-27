import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FitnessController } from './fitness.controller';
import { FitnessService } from './fitness.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [PrismaModule, AuthModule, ConfigModule],
  controllers: [FitnessController],
  providers: [FitnessService],
  exports: [FitnessService],
})
export class FitnessModule {}
