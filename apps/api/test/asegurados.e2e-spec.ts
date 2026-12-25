// necesita la base con el seed, correr con pnpm test:e2e
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp, getOrganizerToken, getProductorToken } from './test-app.helper';

describe('Asegurados (e2e)', () => {
  let app: INestApplication;
  let orgToken: string;
  let prodToken: string;

  beforeAll(async () => {
    app = await createTestApp();
    orgToken = await getOrganizerToken(app);
    prodToken = await getProductorToken(app);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /api/asegurados', () => {
    it('200: el organizador ve todos los asegurados del seed', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/asegurados')
        .set('Authorization', `Bearer ${orgToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
    });

    it('200: el productor solo ve los asegurados de su cartera', async () => {
      const orgRes = await request(app.getHttpServer())
        .get('/api/asegurados')
        .set('Authorization', `Bearer ${orgToken}`);

      const prodRes = await request(app.getHttpServer())
        .get('/api/asegurados')
        .set('Authorization', `Bearer ${prodToken}`)
        .expect(200);

      expect(prodRes.body.length).toBeLessThanOrEqual(orgRes.body.length);
      const prodIds = new Set(prodRes.body.map((a: { productor?: { id: string } }) => a.productor?.id));
      expect(prodIds.size).toBeLessThanOrEqual(1);
    });

    it('401 sin token de autenticación', async () => {
      await request(app.getHttpServer()).get('/api/asegurados').expect(401);
    });
  });

  describe('POST /api/asegurados', () => {
    const DNI_EXISTENTE = '20123456789';

    it('409 si el DNI/CUIL ya está registrado', async () => {
      const prodRes = await request(app.getHttpServer())
        .get('/api/productores')
        .set('Authorization', `Bearer ${orgToken}`);
      const productorId = prodRes.body[0]?.id as string;

      const res = await request(app.getHttpServer())
        .post('/api/asegurados')
        .set('Authorization', `Bearer ${orgToken}`)
        .send({
          nombre: 'Duplicado Test',
          dniCuil: DNI_EXISTENTE,
          productorId,
        });

      expect(res.status).toBe(409);
    });

    it('400 si falta el campo requerido productorId', async () => {
      await request(app.getHttpServer())
        .post('/api/asegurados')
        .set('Authorization', `Bearer ${orgToken}`)
        .send({ nombre: 'Sin Productor', dniCuil: '99000000001' })
        .expect(400);
    });

    it('401 si no hay token', async () => {
      await request(app.getHttpServer())
        .post('/api/asegurados')
        .send({ nombre: 'X', dniCuil: '12345678901', productorId: 'uuid' })
        .expect(401);
    });
  });
});
