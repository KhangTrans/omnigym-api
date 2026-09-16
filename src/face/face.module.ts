import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module';
import { FaceService } from './face.service';
import { FaceController } from './face.controller';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Module({
  imports: [ConfigModule, PrismaModule, JwtModule.register({})],
  controllers: [FaceController],
  providers: [FaceService, JwtAuthGuard],
  exports: [FaceService],
})
export class FaceModule {}

