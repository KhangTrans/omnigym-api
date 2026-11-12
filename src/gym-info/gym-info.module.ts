import { Module } from '@nestjs/common';
import { GymInfoController } from './gym-info.controller';
import { GymInfoService } from './gym-info.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [PrismaModule, AuthModule, NotificationsModule],
  controllers: [GymInfoController],
  providers: [GymInfoService],
  exports: [GymInfoService],
})
export class GymInfoModule {}
