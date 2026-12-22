/**
 * Tests de integración — GET /api/polizas
 *
 * Requieren la base de datos en ejecución con el seed rico aplicado.
 * Ejecutar con: pnpm test:e2e
 */
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp, getOrganizerToken, getProductorToken } from './test-app.helper';

describe('Pólizas — GET /api/polizas (e2e)', () => {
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

  it('200 — el organizador recibe array de pólizas', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/polizas')
      .set('Authorization', `Bearer ${orgToken}`)
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
  });

  it('200 — el productor solo ve pólizas de su cartera', async () => {
    const orgRes = await request(app.getHttpServer())
      .get('/api/polizas')
      .set('Authorization', `Bearer ${orgToken}`);

    const prodRes = await request(app.getHttpServer())
      .get('/api/polizas')
      .set('Authorization', `Bearer ${prodToken}`)
      .expect(200);

    // El productor no puede ver más que el organizador
    expect(prodRes.body.length).toBeLessThanOrEqual(orgRes.body.length);

    // Todas las pólizas del productor deben pertenecer a su cartera
    const prodIds = new Set(
      prodRes.body.map((p: { productor?: { id: string } }) => p.productor?.id),
    );
    expect(prodIds.size).toBeLessThanOrEqual(1);
  });

  it('401 sin token', async () => {
    await request(app.getHttpServer()).get('/api/polizas').expect(401);
  });

  describe('POST /api/polizas — validaciones', () => {
    type Ref = { id: string };
    type PolizaResp = {
      numeroPoliza: string;
      asegurado: Ref; bien: Ref; productor: Ref; compania: Ref;
    };
    let polizas: PolizaResp[];
    let propia: PolizaResp; // póliza de la cartera de Leandro
    let ajena: PolizaResp;  // póliza de otra cartera

    const crear = (token: string, base: PolizaResp, cambios: object = {}) =>
      request(app.getHttpServer())
        .post('/api/polizas')
        .set('Authorization', `Bearer ${token}`)
        .send({
          numeroPoliza: 'POL-E2E',
          aseguradoId: base.asegurado.id,
          bienId: base.bien.id,
          productorId: base.productor.id,
          companiaId: base.compania.id,
          vigenciaInicio: '2026-01-01',
          vigenciaFin: '2027-01-01',
          importeCuotaVigente: 1000,
          ...cambios,
        });

    beforeAll(async () => {
      const server = app.getHttpServer();
      const [todas, propias] = await Promise.all(
        [orgToken, prodToken].map((t) =>
          request(server).get('/api/polizas').set('Authorization', `Bearer ${t}`),
        ),
      );
      polizas = todas.body;
      propia = propias.body[0];
      ajena = polizas.find((p) => p.productor.id !== propia.productor.id)!;
    });

    it('403 — el productor no puede crear póliza en cartera ajena', async () => {
      await crear(prodToken, ajena).expect(403);
    });

    it('403 — el productor no puede usar un asegurado de otra cartera', async () => {
      await crear(prodToken, ajena, { productorId: propia.productor.id }).expect(403);
    });

    it('409 — número de póliza repetido en la misma compañía', async () => {
      await crear(orgToken, propia, { numeroPoliza: propia.numeroPoliza }).expect(409);
    });

    it('400 — vigencia fin anterior o igual al inicio', async () => {
      await crear(orgToken, propia, { vigenciaFin: '2025-12-31' }).expect(400);
      await crear(orgToken, propia, { vigenciaFin: '2026-01-01' }).expect(400);
    });

    it('400 — el bien no pertenece al asegurado', async () => {
      await crear(orgToken, propia, { bienId: ajena.bien.id }).expect(400);
    });
  });
});
