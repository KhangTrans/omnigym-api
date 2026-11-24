// Ép buộc múi giờ toàn ứng dụng sang giờ Việt Nam (UTC+7) ngay từ khi nạp tiến trình Node.js
process.env.TZ = 'Asia/Ho_Chi_Minh';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { json, urlencoded } from 'express';
import * as cookieParser from 'cookie-parser';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(cookieParser());
  app.use(json({ limit: '50mb' }));
  app.use(urlencoded({ extended: true, limit: '50mb' }));
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Tự động loại bỏ các trường không khai báo trong DTO
      forbidNonWhitelisted: true, // Báo lỗi nếu có trường thừa
      transform: true, // Tự động chuyển đổi kiểu dữ liệu
    }),
  );

  // Kích hoạt CORS để cho phép Frontend và Swagger gọi API
  const envOrigins = (process.env.WEB_CLIENT_URL ?? 'http://localhost:3000')
    .split(',')
    .map((url) => url.trim());
  const allowedOrigins = [
    ...envOrigins,
    'http://localhost:5000',
    'http://127.0.0.1:5000',
  ];

  app.enableCors({
    origin: (origin, callback) => {
      // Cho phép requests không có origin (Mobile apps, Postman) hoặc thuộc domain cho phép
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        allowedOrigins.includes('*') ||
        origin.includes('localhost') ||
        origin.includes('127.0.0.1')
      ) {
        callback(null, true);
      } else {
        callback(new Error('Blocked by CORS'));
      }
    },
    credentials: true,
  });

  // Cấu hình Swagger UI
  const config = new DocumentBuilder()
    .setTitle('OmniGym API Documentation')
    .setDescription('Tài liệu API hệ thống quản lý phòng tập gym OmniGym')
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Dán JWT Access Token vào đây (không cần gõ chữ Bearer)',
        in: 'header',
      },
      'JWT-auth',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  const port = process.env.PORT ?? 5000;
  await app.listen(port);
  console.log(`🚀 Server đang chạy tại: http://localhost:${port}/api`);
  console.log(`📖 Swagger UI sẵn sàng tại: http://localhost:${port}/docs`);
}
bootstrap();
