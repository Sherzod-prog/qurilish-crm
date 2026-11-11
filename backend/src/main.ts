import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  app.setGlobalPrefix('api');
  app.use(helmet());
  app.enableCors({
    origin: (config.get<string>('CORS_ORIGIN') ?? 'http://localhost:3001').split(','),
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new PrismaExceptionFilter());
  app.enableShutdownHooks();

  const swagger = new DocumentBuilder()
    .setTitle('Qurilish CRM/ERP API')
    .setDescription(
      'Multi-tenant qurilish CRM/ERP tizimi. SuperAdmin kompaniyani `x-company-id` sarlavhasi orqali tanlaydi.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addGlobalParameters({
      in: 'header',
      name: 'x-company-id',
      required: false,
      description: 'Faqat SuperAdmin uchun: ishlanayotgan kompaniya ID si',
    })
    .build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, swagger));

  const port = Number(config.get('PORT') ?? 3000);
  await app.listen(port);
  Logger.log(`API: http://localhost:${port}/api  |  Swagger: http://localhost:${port}/docs`, 'Bootstrap');
}
await bootstrap();
