import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { RedisModule } from './redis/redis.module';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { GymInfoModule } from './gym-info/gym-info.module';
import { FacilitiesModule } from './facilities/facilities.module';
import { StaffModule } from './staff/staff.module';
import { ManagersModule } from './managers/managers.module';
import { CustomersModule } from './customers/customers.module';
import { TrainersModule } from './trainers/trainers.module';
import { PackagesModule } from './packages/packages.module';
import { FitnessModule } from './fitness/fitness.module';
import { ExercisesModule } from './exercises/exercises.module';
import { KycModule } from './kyc/kyc.module';
import { PaymentModule } from './payment/payment.module';
import { WorkoutPlansModule } from './workout-plans/workout-plans.module';
import { CheckInModule } from './check-in/check-in.module';
import { CustomerAvailabilitiesModule } from './customer-availabilities/customer-availabilities.module';
import { ChatModule } from './chat/chat.module';
import { NotificationsModule } from './notifications/notifications.module';
import { NutritionPlansModule } from './nutrition-plans/nutrition-plans.module';
import { BlogsModule } from './blogs/blogs.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', 'omnigym-api/.env'],
    }),
    RedisModule,
    PrismaModule,
    AuthModule,
    GymInfoModule,
    FacilitiesModule,
    StaffModule,
    ManagersModule,
    CustomersModule,
    TrainersModule,
    PackagesModule,
    FitnessModule,
    ExercisesModule,
    KycModule,
    PaymentModule,
    WorkoutPlansModule,
    CheckInModule,
    CustomerAvailabilitiesModule,
    ChatModule,
    NotificationsModule,
    NutritionPlansModule,
    BlogsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
