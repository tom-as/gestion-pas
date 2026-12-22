/**
 * Tests de integración — qué ve cada perfil y a qué puede entrar.
 * Todo lo que un listado muestra se tiene que poder abrir, y lo ajeno tiene que dar 403.
 *
 * Requieren la base de datos en ejecución con el seed rico aplicado.
 */
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp, getAseguradoToken, getOrganizerToken, getProductorToken } from './test-app.helper';

type Ref = { id: string };
type Registro = Ref & { asegurado: Ref; productor: Ref; bien?: Ref };

describe('Accesos y referencias por perfil (e2e)', () => {
  let app: INestApplication;
  let tokens: Record<'organizador' | 'productor' | 'asegurado', string>;

  const get = (token: string, url: string) =>
    request(app.getHttpServer()).get(`/api${url}`).set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    app = await createTestApp();
    tokens = {
      organizador: await getOrganizerToken(app),
      productor: await getProductorToken(app),
      asegurado: await getAseguradoToken(app),
    };
  });

  afterAll(() => app.close());

  it.each(['polizas', 'siniestros', 'reclamos'])('%s: cada perfil ve lo suyo y puede abrir lo que referencia', async (recurso) => {
    const { body: todos } = await get(tokens.organizador, `/${recurso}`).expect(200);

    for (const perfil of ['productor', 'asegurado'] as const) {
      const token = tokens[perfil];
      const { body: propios } = await get(token, `/${recurso}`).expect(200);
      expect(propios.length).toBeGreaterThan(0);

      // Ve todos los suyos, no solo algunos
      const titular = (r: Registro) => r[perfil].id;
      expect(propios.length).toBe(todos.filter((r: Registro) => titular(r) === titular(propios[0])).length);

      const r: Registro = propios[0];
      await get(token, `/${recurso}/${r.id}`).expect(200);
      await get(token, `/asegurados/${r.asegurado.id}`).expect(200);
      if (r.bien) await get(token, `/bienes/${r.bien.id}`).expect(200);

      const ajeno = todos.find((t: Registro) => titular(t) !== titular(r));
      await get(token, `/${recurso}/${ajeno.id}`).expect(403);
      if (ajeno.bien) await get(token, `/bienes/${ajeno.bien.id}`).expect(403);
    }
  });

  it('403 — el asegurado no accede a los endosos ni a las cuotas de una póliza ajena', async () => {
    const { body: todas } = await get(tokens.organizador, '/polizas');
    const { body: propias } = await get(tokens.asegurado, '/polizas');
    const ajena = todas.find((p: Registro) => p.asegurado.id !== propias[0].asegurado.id);
    await get(tokens.asegurado, `/polizas/${propias[0].id}/endosos`).expect(200);
    await get(tokens.asegurado, `/polizas/${ajena.id}/endosos`).expect(403);
    await get(tokens.asegurado, `/cuotas?polizaId=${ajena.id}`).expect(403);
  });

  it('403 — el productor no puede crear un reclamo para un asegurado de otra cartera', async () => {
    const { body: todas } = await get(tokens.organizador, '/polizas');
    const { body: propias } = await get(tokens.productor, '/polizas');
    const productorId = propias[0].productor.id;
    const ajena = todas.find((p: Registro) => p.productor.id !== productorId);
    await request(app.getHttpServer())
      .post('/api/reclamos')
      .set('Authorization', `Bearer ${tokens.productor}`)
      .send({ tipo: 'otro', fechaApertura: '2026-12-01', aseguradoId: ajena.asegurado.id, productorId })
      .expect(403);
  });
});
