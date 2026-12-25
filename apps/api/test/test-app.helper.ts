// levanta la api para los tests con la base del .env
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';

export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return app;
}

export async function getOrganizerToken(app: INestApplication): Promise<string> {
  const res = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ identificadorAcceso: 'florencia@gestionpas.com.ar', password: 'admin1234' });
  return res.body.accessToken as string;
}

export async function getProductorToken(app: INestApplication): Promise<string> {
  const res = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ identificadorAcceso: 'leandro@gestionpas.com.ar', password: 'productor1234' });
  return res.body.accessToken as string;
}

export async function getAseguradoToken(app: INestApplication): Promise<string> {
  const res = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ identificadorAcceso: 'carlos@gestionpas.com.ar', password: 'cliente1234' });
  return res.body.accessToken as string;
}
