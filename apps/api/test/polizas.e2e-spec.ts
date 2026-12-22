/**
 * Tests de integración — GET /api/polizas
 *
 * Requieren la base de datos en ejecución con el seed rico aplicado.
 * Ejecutar con: pnpm test:e2e
 */
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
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

  describe('POST /api/polizas/:id/endosos — cuota vigente', () => {
    // Crea datos: usa una póliza propia del test y la elimina al terminar
    let polizaId: string;
    let bienId: string;
    const numeroPoliza = `POL-E2E-${Date.now()}`;

    const endosar = (body: object) =>
      request(app.getHttpServer())
        .post(`/api/polizas/${polizaId}/endosos`)
        .set('Authorization', `Bearer ${prodToken}`)
        .send({ numeroEndoso: 'END-E2E', tipoModificacion: 'refacturacion', ...body })
        .expect(201);

    const cuotaVigente = async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/polizas/${polizaId}`)
        .set('Authorization', `Bearer ${prodToken}`)
        .expect(200);
      return Number(res.body.importeCuotaVigente);
    };

    beforeAll(async () => {
      const lista = await request(app.getHttpServer())
        .get('/api/polizas')
        .set('Authorization', `Bearer ${prodToken}`);
      const base = lista.body.find((p: { bien: { sumaAsegurada: string | null } }) => p.bien.sumaAsegurada !== null);
      bienId = base.bien.id;
      const res = await request(app.getHttpServer())
        .post('/api/polizas')
        .set('Authorization', `Bearer ${prodToken}`)
        .send({
          numeroPoliza,
          aseguradoId: base.asegurado.id,
          bienId: base.bien.id,
          productorId: base.productor.id,
          companiaId: base.compania.id,
          vigenciaInicio: '2026-01-01',
          vigenciaFin: '2027-01-01',
          importeCuotaVigente: 1000,
        })
        .expect(201);
      polizaId = res.body.id;
    });

    afterAll(async () => {
      await app.get(DataSource).query('DELETE FROM polizas WHERE numero_poliza = $1', [numeroPoliza]);
    });

    it('un endoso con importe actualiza la cuota de la póliza', async () => {
      await endosar({ fechaEmision: '2026-06-01', importeActualizado: 1500 });
      expect(await cuotaVigente()).toBe(1500);
    });

    it('un endoso sin importe no la modifica', async () => {
      await endosar({ fechaEmision: '2026-07-01' });
      expect(await cuotaVigente()).toBe(1500);
    });

    it('un endoso anterior cargado después no pisa el importe vigente', async () => {
      await endosar({ fechaEmision: '2026-03-01', importeActualizado: 1200 });
      expect(await cuotaVigente()).toBe(1500);
    });

    it('un endoso de la misma fecha reemplaza al anterior', async () => {
      await endosar({ fechaEmision: '2026-06-01', importeActualizado: 1600 });
      expect(await cuotaVigente()).toBe(1600);
    });

    it('un endoso con suma asegurada actualiza el bien, salvo que haya uno posterior', async () => {
      const suma = async () => {
        const res = await request(app.getHttpServer())
          .get(`/api/bienes/${bienId}`)
          .set('Authorization', `Bearer ${prodToken}`)
          .expect(200);
        return Number(res.body.sumaAsegurada);
      };
      const original = await suma();
      try {
        await endosar({ fechaEmision: '2026-08-01', sumaAseguradaActualizada: original + 5000 });
        expect(await suma()).toBe(original + 5000);
        await endosar({ fechaEmision: '2026-02-01', sumaAseguradaActualizada: 1 });
        expect(await suma()).toBe(original + 5000);
      } finally {
        await app.get(DataSource).query('UPDATE bienes_asegurados SET suma_asegurada = $1 WHERE id = $2', [original, bienId]);
      }
    });
  });
});
