/**
 * Tests de integración — cuotas vencidas, avisos de vencimiento y renovación de pólizas.
 * Usa pólizas propias del test y las elimina al terminar.
 */
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { hoyMasDiasISO } from '../src/common/fechas';
import { VencimientosService } from '../src/vencimientos/vencimientos.service';
import { createTestApp, getAseguradoToken, getProductorToken } from './test-app.helper';

const PREFIJO = `VENC-E2E-${Date.now()}`;
const ddmmaaaa = (iso: string) => iso.split('-').reverse().join('/');

describe('Vencimientos y renovación (e2e)', () => {
  let app: INestApplication;
  let productor: string; // Leandro
  let asegurado: string; // Carlos, su cliente
  let base: { asegurado: { id: string }; bien: { id: string }; productor: { id: string }; compania: { id: string; nombre: string; periodoDGraciaDias: number } };
  let previas: string[];
  let numero = 0;

  const http = (metodo: 'get' | 'post' | 'patch', token: string, url: string) =>
    request(app.getHttpServer())[metodo](`/api${url}`).set('Authorization', `Bearer ${token}`);

  const crearPoliza = async (diasFin: number) => {
    const res = await http('post', productor, '/polizas').send({
      numeroPoliza: `${PREFIJO}-${++numero}`,
      aseguradoId: base.asegurado.id, bienId: base.bien.id, productorId: base.productor.id, companiaId: base.compania.id,
      vigenciaInicio: hoyMasDiasISO(diasFin - 365), vigenciaFin: hoyMasDiasISO(diasFin), importeCuotaVigente: 1000,
    }).expect(201);
    return res.body as { id: string; numeroPoliza: string };
  };
  const crearCuota = (polizaId: string, numeroCuota: number, dias: number, estado = 'pendiente') =>
    http('post', productor, '/cuotas').send({ polizaId, numeroCuota, importe: 1000, fechaVencimiento: hoyMasDiasISO(dias), estado }).expect(201);
  const avisosDe = async (token: string, polizaId: string): Promise<{ tipo: string; titulo: string; subtitulo: string }[]> =>
    (await http('get', token, '/notificaciones/no-leidas').expect(200)).body.filter((n: { href: string }) => n.href === `/polizas/${polizaId}`);
  const tipos = async (token: string, polizaId: string) => (await avisosDe(token, polizaId)).map((n) => n.tipo).sort();

  beforeAll(async () => {
    app = await createTestApp();
    previas = (await app.get(DataSource).query('SELECT id FROM notificaciones')).map((n: { id: string }) => n.id);
    productor = await getProductorToken(app);
    asegurado = await getAseguradoToken(app);
    base = (await http('get', asegurado, '/polizas')).body[0];
  });

  afterAll(async () => {
    const db = app.get(DataSource);
// Solo los avisos generados por este test
    await db.query('DELETE FROM notificaciones WHERE id <> ALL($1)', [previas]);
    await db.query('DELETE FROM polizas WHERE numero_poliza LIKE $1', [`${PREFIJO}%`]);
    await app.close();
  });

  it('avisa una sola vez de cada cuota y póliza, a quien corresponde', async () => {
    const gracia = base.compania.periodoDGraciaDias;
    const poliza = await crearPoliza(20);
    await crearCuota(poliza.id, 1, -1);                          // vencida
    await crearCuota(poliza.id, 2, 0);                           // vence hoy: todavía pendiente
    await crearCuota(poliza.id, 3, 6);                           // falta para avisar
    await crearCuota(poliza.id, 4, -gracia, 'rechazada');        // último día de gracia
    await crearCuota(poliza.id, 5, -gracia - 1, 'rechazada');    // gracia terminada
    await crearCuota(poliza.id, 6, -2, 'pagada');

    const servicio = app.get(VencimientosService);
    expect(await servicio.avisar()).toBeGreaterThan(0);
    expect(await servicio.avisar()).toBe(0);

    expect(await tipos(asegurado, poliza.id)).toEqual(['cuota_impaga', 'cuota_impaga', 'cuota_por_vencer', 'poliza_por_vencer']);
    expect(await tipos(productor, poliza.id)).toEqual(['cuota_impaga', 'cuota_impaga', 'fin_gracia', 'poliza_por_vencer']);
    const rechazo = (await avisosDe(asegurado, poliza.id)).find((n) => n.titulo.includes('cuota 4'))!;
    expect(rechazo.subtitulo).toContain(`hasta el ${ddmmaaaa(hoyMasDiasISO(0))}`);

    const { body: cuotas } = await http('get', productor, `/cuotas?polizaId=${poliza.id}`);
    expect(cuotas.map((c: { estado: string }) => c.estado)).toEqual(['vencida', 'pendiente', 'pendiente', 'rechazada', 'rechazada', 'pagada']);
    // Avisar no suspende
    expect((await http('get', productor, `/polizas/${poliza.id}`)).body.estado).toBe('activa');
  });

  it('la póliza vencida se suspende, no se reactiva sin renovar y al renovarla vuelve a estar activa', async () => {
    const { id, numeroPoliza } = await crearPoliza(-3);
    expect((await http('get', productor, `/polizas/${id}`)).body.estado).toBe('suspendida');
    await app.get(VencimientosService).avisar();
    expect(await tipos(asegurado, id)).toEqual(['poliza_vencida']);
    await http('patch', productor, `/polizas/${id}`).send({ estado: 'activa' }).expect(400);

    const fin = hoyMasDiasISO(362);
    const datos = { numeroEndoso: `${numeroPoliza}-R1`, vigenciaFin: fin, fechaEmision: hoyMasDiasISO(0), importeActualizado: 1300 };
    await http('post', asegurado, `/polizas/${id}/renovar`).send(datos).expect(403);
    await http('post', productor, `/polizas/${id}/renovar`).send({ ...datos, vigenciaFin: hoyMasDiasISO(-1) }).expect(400);
    const { body: renovada } = await http('post', productor, `/polizas/${id}/renovar`).send(datos).expect(201);
    expect(renovada).toMatchObject({ estado: 'activa', vigenciaFin: fin, vigenciaInicio: hoyMasDiasISO(-368) });
    expect(Number(renovada.importeCuotaVigente)).toBe(1300);

    const { body: endosos } = await http('get', asegurado, `/polizas/${id}/endosos`);
    expect(endosos).toHaveLength(1);
    expect(endosos[0].tipoModificacion).toBe(`Renovación hasta el ${ddmmaaaa(fin)}`);
    // Repetir la misma renovación no la duplica
    await http('post', productor, `/polizas/${id}/renovar`).send(datos).expect(400);
  });

  it('renovar no levanta una suspensión manual ni revive una anulada', async () => {
    const { id } = await crearPoliza(10);
    const datos = { numeroEndoso: 'R', vigenciaFin: hoyMasDiasISO(375), fechaEmision: hoyMasDiasISO(0) };
    await http('patch', productor, `/polizas/${id}`).send({ estado: 'suspendida' }).expect(200);
    expect((await http('post', productor, `/polizas/${id}/renovar`).send(datos).expect(201)).body.estado).toBe('suspendida');
    await http('patch', productor, `/polizas/${id}`).send({ estado: 'anulada' }).expect(200);
    await http('post', productor, `/polizas/${id}/renovar`).send({ ...datos, vigenciaFin: hoyMasDiasISO(700) }).expect(400);
  });
});
