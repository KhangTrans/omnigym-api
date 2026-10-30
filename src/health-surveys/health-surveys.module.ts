import { Module } from '@nestjs/common';
import { HealthSurveysService } from './health-surveys.service';
import { HealthSurveysController } from './health-surveys.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [HealthSurveysController],
  providers: [HealthSurveysService],
  exports: [HealthSurveysService],
})
export class HealthSurveysModule {}
