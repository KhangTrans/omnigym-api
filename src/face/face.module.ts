import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FaceService } from './face.service';
import { FaceController } from './face.controller';

@Module({
  imports: [ConfigModule],
  controllers: [FaceController],
  providers: [FaceService],
  exports: [FaceService],
})
export class FaceModule {}
