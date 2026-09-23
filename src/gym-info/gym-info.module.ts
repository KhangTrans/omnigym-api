import { Module } from '@nestjs/common';
import { GymInfoController } from './gym-info.controller';
import { GymInfoService } from './gym-info.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [GymInfoController],
  providers: [GymInfoService],
  exports: [GymInfoService],
})
export class GymInfoModule {}
