import { Module } from '@nestjs/common';
import { CustomerAvailabilitiesController } from './customer-availabilities.controller';
import { CustomerAvailabilitiesService } from './customer-availabilities.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [CustomerAvailabilitiesController],
  providers: [CustomerAvailabilitiesService],
  exports: [CustomerAvailabilitiesService],
})
export class CustomerAvailabilitiesModule {}
