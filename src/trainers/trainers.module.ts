import { Module } from '@nestjs/common';
import { TrainersController } from './trainers.controller';
import { TrainersService } from './trainers.service';
import { CertificatesController } from './certificates.controller';
import { CertificateVerifierService } from './certificate-verifier.service';
import { TrainerAiPlanController } from './trainer-ai-plan.controller';
import { TrainerAiPlanService } from './trainer-ai-plan.service';
import { TrainerRecommendationService } from './trainer-recommendation.service';
import { AuthModule } from '../auth/auth.module';
import { MailModule } from '../mail/mail.module';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';

@Module({
  imports: [AuthModule, MailModule, CloudinaryModule],
  controllers: [
    TrainersController,
    CertificatesController,
    TrainerAiPlanController,
  ],
  providers: [
    TrainersService,
    CertificateVerifierService,
    TrainerAiPlanService,
    TrainerRecommendationService,
  ],
  exports: [
    TrainersService,
    CertificateVerifierService,
    TrainerAiPlanService,
    TrainerRecommendationService,
  ],
})
export class TrainersModule {}
