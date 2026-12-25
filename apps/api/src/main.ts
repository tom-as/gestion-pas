import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const isProduction = process.env.NODE_ENV === 'production';

  // en produccion no arranca sin JWT_SECRET
  if (isProduction && !process.env.JWT_SECRET) {
    console.error('FATAL: JWT_SECRET no está definido. El servidor no arrancará en producción sin él.');
    process.exit(1);
  }

  const app = await NestFactory.create(AppModule);

  app.use(helmet());

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,           // saca los campos que no estan en el dto
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // en desarrollo se acepta cualquier origen para probar desde el celular
  const frontendUrl = process.env.FRONTEND_URL;
  if (isProduction && !frontendUrl) {
    console.warn('ADVERTENCIA: FRONTEND_URL no definida en producción, CORS puede bloquear el frontend.');
  }
  app.enableCors({
    origin: isProduction ? frontendUrl : true,
    credentials: true,
  });

  // swagger, solo en desarrollo
  if (!isProduction) {
    const config = new DocumentBuilder()
      .setTitle('Gestión PAS API')
      .setDescription('Sistema de gestión para Gestión PAS')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = process.env.PORT ?? 3000;
  const host = process.env.HOST ?? '0.0.0.0';
  await app.listen(port, host);
  console.log(`API corriendo en http://${host}:${port}/api`);
  if (!isProduction) {
    console.log(`Swagger en http://localhost:${port}/api/docs`);
  }
}

bootstrap();
