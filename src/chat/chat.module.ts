import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';
import { ChatService } from './services/chat.service';
import { ChatEncryptionService } from './services/chat-encryption.service';
import { ChatController } from './chat.controller';
import { ChatGateway } from './chat.gateway';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    AuthModule,
    CloudinaryModule,
  ],
  controllers: [ChatController],
  providers: [
    ChatService,
    ChatEncryptionService,
    ChatGateway,
  ],
  exports: [ChatService, ChatEncryptionService],
})
export class ChatModule {}
