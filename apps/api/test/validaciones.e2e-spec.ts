/**
 * Tests de integración — fechas futuras y datos que no entran en su columna dan 400 con un mensaje claro.
 *
 * Requieren la base de datos en ejecución con el seed rico aplicado.
 */
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Siniestro } from '../src/database/entities/siniestro.entity';
import { hoyISO, hoyMasDiasISO } from '../src/common/fechas';
import { createTestApp, getAseguradoToken, getOrganizerToken } from './test-app.helper';

describe('Validación de fechas y largos (e2e)', () => {
  let app: INestApplication;
  let organizador: string;
  let asegurado: string;
  let refs: { aseguradoId: string; bienId: string; productorId: string; companiaId: string };

  const post = (token: string, url: string, datos: object) =>
    request(app.getHttpServer()).post(`/api${url}`).set('Authorization', `Bearer ${token}`).send(datos);

  beforeAll(async () => {
    app = await createTestApp();
    organizador = await getOrganizerToken(app);
    asegurado = await getAseguradoToken(app);
    const { body: [p] } = await request(app.getHttpServer()).get('/api/polizas').set('Authorization', `Bearer ${asegurado}`);
    refs = { aseguradoId: p.asegurado.id, bienId: p.bien.id, productorId: p.productor.id, companiaId: p.compania.id };
  });

  afterAll(() => app.close());

  it('siniestro: acepta hoy y rechaza mañana', async () => {
    const { body } = await post(asegurado, '/siniestros', { ...refs, tipo: 'colision', fechaOcurrencia: hoyISO() }).expect(201);
    await app.get(DataSource).getRepository(Siniestro).delete(body.id);
    const futuro = await post(asegurado, '/siniestros', { ...refs, tipo: 'colision', fechaOcurrencia: hoyMasDiasISO(1) }).expect(400);
    expect(futuro.body.message).toEqual(['fechaOcurrencia no puede ser una fecha futura']);
  });

  it('siniestro: rechaza un lugar demasiado largo y una hora inexistente', async () => {
    const { body } = await post(asegurado, '/siniestros', {
      ...refs, tipo: 'colision', fechaOcurrencia: hoyISO(), lugarOcurrencia: 'x'.repeat(501), horaOcurrencia: '25:00',
    }).expect(400);
    expect(body.message).toHaveLength(2);
    expect(body.message.join()).toContain('lugarOcurrencia no puede superar los 500 caracteres');
  });

  it('reclamo y asegurado: rechazan fechas futuras', async () => {
    const { aseguradoId, productorId } = refs;
    await post(asegurado, '/reclamos', { aseguradoId, productorId, tipo: 'facturacion', fechaApertura: hoyMasDiasISO(1) }).expect(400);
    await post(organizador, '/asegurados', { nombre: 'X', dniCuil: '99999999', productorId, fechaNacimiento: hoyMasDiasISO(1) }).expect(400);
    await post(organizador, '/asegurados', { nombre: 'x'.repeat(201), dniCuil: '99999999', productorId }).expect(400);
  });
});
