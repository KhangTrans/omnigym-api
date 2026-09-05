import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Tự động loại bỏ các trường không khai báo trong DTO
      forbidNonWhitelisted: true, // Báo lỗi nếu có trường thừa
      transform: true, // Tự động chuyển đổi kiểu dữ liệu
    }),
  );

  // Kích hoạt CORS để cho phép Frontend gọi API (đọc từ .env, hỗ trợ nhiều domain cách nhau bởi dấu phẩy)
  const allowedOrigins = (process.env.WEB_CLIENT_URL ?? 'http://localhost:3000')
    .split(',')
    .map((url) => url.trim());

  app.enableCors({
    origin: (origin, callback) => {
      // Cho phép requests không có origin (Mobile apps, Postman) hoặc thuộc domain cấu hình trong WEB_CLIENT_URL
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        allowedOrigins.includes('*')
      ) {
        callback(null, true);
      } else {
        callback(new Error('Blocked by CORS'));
      }
    },
    credentials: true,
  });

  await app.listen(process.env.PORT ?? 5000);
}
bootstrap();
