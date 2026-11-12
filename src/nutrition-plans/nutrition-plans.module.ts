import { Module } from '@nestjs/common';
import { NutritionPlansController } from './nutrition-plans.controller';
import { NutritionPlansService } from './nutrition-plans.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [PrismaModule, AuthModule, NotificationsModule],
  controllers: [NutritionPlansController],
  providers: [NutritionPlansService],
  exports: [NutritionPlansService],
})
export class NutritionPlansModule {}
