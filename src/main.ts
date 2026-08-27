import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,       // Tự động loại bỏ các trường không khai báo trong DTO
      forbidNonWhitelisted: true, // Báo lỗi nếu có trường thừa
      transform: true,       // Tự động chuyển đổi kiểu dữ liệu
    }),
  );
  
  // Kích hoạt CORS để cho phép Frontend gọi API
  app.enableCors({
    origin: process.env.WEB_CLIENT_URL ?? 'http://localhost:3000',
    credentials: true,
  });

  await app.listen(process.env.PORT ?? 5000);
}
bootstrap();
