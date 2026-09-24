import { Module, OnModuleInit } from '@nestjs/common';
import { FacilitiesController } from './facilities.controller';
import { FacilitiesService } from './facilities.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';

@Module({
  imports: [PrismaModule, AuthModule, CloudinaryModule],
  controllers: [FacilitiesController],
  providers: [FacilitiesService],
  exports: [FacilitiesService],
})
export class FacilitiesModule implements OnModuleInit {
  constructor(private readonly facilitiesService: FacilitiesService) {}

  async onModuleInit() {
    // Seed initial facilities inventory if empty
    await this.facilitiesService.seedInitialFacilitiesIfEmpty();
  }
}
