/**
 * Tests de integración — la importación acepta lo que genera la exportación
 * y rechaza, sin guardar nada, los archivos con otros encabezados.
 *
 * Requieren la base de datos en ejecución con el seed rico aplicado.
 */
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp, getOrganizerToken } from './test-app.helper';

const ENTIDADES = ['companias', 'productores', 'asegurados', 'bienes', 'polizas', 'endosos', 'cuotas', 'siniestros', 'reclamos'];

describe('Importación de CSV (e2e)', () => {
  let app: INestApplication;
  let token: string;

  const exportar = async (entidad: string) =>
    (await request(app.getHttpServer()).get(`/api/export/${entidad}.csv`).set('Authorization', `Bearer ${token}`).expect(200)).text;
  const importar = (entidad: string, csv: string) =>
    request(app.getHttpServer()).post(`/api/import/${entidad}`).set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from(csv), `${entidad}.csv`);

  beforeAll(async () => {
    app = await createTestApp();
    token = await getOrganizerToken(app);
  });

  afterAll(() => app.close());

  it.each(ENTIDADES)('%s: acepta su propia exportación y omite lo que ya existe', async (entidad) => {
    const { body } = await importar(entidad, await exportar(entidad)).expect(201);
    expect(body).toMatchObject({ inserted: 0, errors: [] });
  });

  it('400 — rechaza el archivo de cualquier otra entidad', async () => {
    for (const origen of ENTIDADES) {
      const csv = await exportar(origen);
      for (const destino of ENTIDADES.filter((e) => e !== origen)) await importar(destino, csv).expect(400);
    }
  });

  it('400 — nombra las columnas que faltan y las desconocidas, y no guarda nada', async () => {
    const antes = await exportar('companias');
    const { body } = await importar('companias', 'nombre,telefno\nNo Guardar,123').expect(400);
    expect(body.message).toContain('Columnas desconocidas: telefno');
    const falta = await importar('productores', 'nombre\nNo Guardar').expect(400);
    expect(falta.body.message).toContain('Faltan columnas: dni_cuil');
    expect(await exportar('companias')).toBe(antes);
  });

  it('400 — archivo vacío o separado por punto y coma', async () => {
    await importar('companias', '\n').expect(400);
    const { body } = await importar('companias', 'id;nombre\n;No Guardar').expect(400);
    expect(body.message).toContain('punto y coma');
  });

  it('acepta mayúsculas, espacios y columnas opcionales ausentes', async () => {
    const [, primera] = (await exportar('companias')).split('\r\n');
    const { body } = await importar('companias', ` Nombre ,\n${primera.split(',')[1]},`).expect(201);
    expect(body).toMatchObject({ inserted: 0, skipped: 1, errors: [] });
  });
});
