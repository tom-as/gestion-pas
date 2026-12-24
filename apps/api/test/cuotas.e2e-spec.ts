/**
 * Tests de integración — GET /api/cuotas/vencimientos-proximos
 *
 * Requieren la base de datos en ejecución con el seed rico aplicado.
 * Ejecutar con: pnpm test:e2e
 */
import request from 'supertest';
import { DataSource } from 'typeorm';
import { INestApplication } from '@nestjs/common';
import { Cuota } from '../src/database/entities/cuota.entity';
import { createTestApp, getOrganizerToken, getProductorToken } from './test-app.helper';

// Regex para detectar string ISO 8601 (date o datetime)
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}/;

describe('Cuotas — GET /api/cuotas/vencimientos-proximos (e2e)', () => {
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

  it('200 — devuelve un array (puede estar vacío según el seed)', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/cuotas/vencimientos-proximos?dias=365')
      .set('Authorization', `Bearer ${orgToken}`)
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
  });

  it('todas las cuotas devueltas tienen estado PENDIENTE', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/cuotas/vencimientos-proximos?dias=365')
      .set('Authorization', `Bearer ${orgToken}`)
      .expect(200);

    for (const cuota of res.body as Array<{ estado: string }>) {
      expect(cuota.estado).toBe('pendiente');
    }
  });

  it('fechaVencimiento es un string ISO (YYYY-MM-DD...) en cada cuota', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/cuotas/vencimientos-proximos?dias=365')
      .set('Authorization', `Bearer ${orgToken}`)
      .expect(200);

    for (const cuota of res.body as Array<{ fechaVencimiento: string }>) {
      expect(cuota.fechaVencimiento).toMatch(ISO_DATE_RE);
    }
  });

  it('el productor solo ve cuotas de su cartera', async () => {
    const orgRes = await request(app.getHttpServer())
      .get('/api/cuotas/vencimientos-proximos?dias=365')
      .set('Authorization', `Bearer ${orgToken}`);

    const prodRes = await request(app.getHttpServer())
      .get('/api/cuotas/vencimientos-proximos?dias=365')
      .set('Authorization', `Bearer ${prodToken}`)
      .expect(200);

    expect(prodRes.body.length).toBeLessThanOrEqual(orgRes.body.length);
  });

  it('400 — polizaId que no es un UUID', async () => {
    await request(app.getHttpServer())
      .get('/api/cuotas?polizaId=abc')
      .set('Authorization', `Bearer ${orgToken}`)
      .expect(400);
  });

  it('401 sin token de autenticación', async () => {
    await request(app.getHttpServer())
      .get('/api/cuotas/vencimientos-proximos')
      .expect(401);
  });

  it('responde 200 con el parámetro dias omitido (usa el default de 30 días)', async () => {
    await request(app.getHttpServer())
      .get('/api/cuotas/vencimientos-proximos')
      .set('Authorization', `Bearer ${orgToken}`)
      .expect(200);
  });
});

describe('Cuotas — alta (e2e)', () => {
  let app: INestApplication;
  let token: string;
  let polizaId: string;
  const creadas: string[] = [];

  const crear = (datos: Record<string, unknown>) =>
    request(app.getHttpServer()).post('/api/cuotas').set('Authorization', `Bearer ${token}`)
      .send({ numeroCuota: 901, importe: 100, fechaVencimiento: '2030-06-15', polizaId, ...datos });

  beforeAll(async () => {
    app = await createTestApp();
    token = await getProductorToken(app);
    const { body } = await request(app.getHttpServer()).get('/api/polizas').set('Authorization', `Bearer ${token}`);
    polizaId = body[0].id;
  });

  afterAll(async () => {
    if (creadas.length) await app.get(DataSource).getRepository(Cuota).delete(creadas);
    await app.close();
  });

  it('409 — la misma cuota no se carga dos veces, ni con altas simultáneas', async () => {
    const respuestas = await Promise.all([crear({}), crear({}), crear({ fechaVencimiento: '2030-07-01' })]);
    creadas.push(...respuestas.filter((r) => r.status === 201).map((r) => r.body.id));
    expect(respuestas.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    expect(respuestas.find((r) => r.status === 409)!.body.message).toContain('ya tiene cargada la cuota 901');
  });

  it('201 — el número se puede repetir en el período siguiente, y otro número en el mismo', async () => {
    for (const datos of [{ fechaVencimiento: '2031-06-15' }, { numeroCuota: 902 }]) {
      const { body } = await crear(datos).expect(201);
      creadas.push(body.id);
    }
  });

  it('400 — importe o número fuera de rango', async () => {
    const { body } = await crear({ numeroCuota: 903, importe: 1e15 }).expect(400);
    expect(body.message).toEqual(['importe es demasiado grande']);
    await crear({ numeroCuota: 1e12 }).expect(400);
  });
});
