/**
 * Tests de integración — GET /api/reportes/graficos
 * Los totales de los gráficos tienen que coincidir con los demás reportes y con la cartera de cada perfil.
 */
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp, getAseguradoToken, getOrganizerToken, getProductorToken } from './test-app.helper';

describe('Reportes — gráficos (e2e)', () => {
  let app: INestApplication;
  let organizador: string;
  let productor: string;

  const get = (token: string, url: string) =>
    request(app.getHttpServer()).get(`/api${url}`).set('Authorization', `Bearer ${token}`);
  const total = (n: number[]) => n.reduce((a, b) => a + b, 0);

  beforeAll(async () => {
    app = await createTestApp();
    organizador = await getOrganizerToken(app);
    productor = await getProductorToken(app);
  });
  afterAll(() => app.close());

  it.each(['organizador', 'productor'])('%s: coincide con el resto de los reportes', async (perfil) => {
    const token = perfil === 'organizador' ? organizador : productor;
    const { body: g } = await get(token, '/reportes/graficos').expect(200);
    const { body: c } = await get(token, '/reportes/comisiones').expect(200);
    const { body: polizas } = await get(token, '/polizas');
    const { body: siniestros } = await get(token, '/siniestros');

    const volumen = total(g.volumen.filas.flatMap((f: { importes: number[] }) => f.importes));
    expect(volumen).toBe(total(c.productores.map((p: { totalImporteCuotasMes: number }) => p.totalImporteCuotasMes)));
    expect(total(g.companias.map((x: { polizas: number }) => x.polizas))).toBe(polizas.length);
    expect(total(g.companias.map((x: { siniestros: number }) => x.siniestros))).toBe(siniestros.length);
    expect(g.cobranza).toHaveLength(12);
    expect(g.tramites).toHaveLength(12);

    // Solo pólizas que ese perfil puede abrir
    const propias = new Set(polizas.map((p: { id: string }) => p.id));
    expect(g.polizas.every((p: { id: string }) => propias.has(p.id))).toBe(true);
  });

  it('403 — el asegurado no accede', async () => {
    await get(await getAseguradoToken(app), '/reportes/graficos').expect(403);
  });
});
