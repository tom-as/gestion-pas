/**
 * Tests de integración — la importación acepta lo que genera la exportación
 * y rechaza, sin guardar nada, los archivos con otros encabezados.
 *
 * Requieren la base de datos en ejecución con el seed rico aplicado.
 */
import request from 'supertest';
import { DataSource, Like } from 'typeorm';
import { INestApplication } from '@nestjs/common';
import { CompaniaAseguradora } from '../src/database/entities/compania-aseguradora.entity';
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

  it('una fila inválida se informa y no corta la importación', async () => {
    const { body } = await importar('companias', [
      'nombre,periodicidad_refacturacion', 'Test CSV A,mensual', 'Test CSV B,bimestral', `${'x'.repeat(201)},`, 'Test CSV C,mensual',
    ].join('\n')).expect(201);
    await app.get(DataSource).getRepository(CompaniaAseguradora).delete({ nombre: Like('Test CSV %') });
    expect(body.inserted).toBe(2);
    expect(body.errors.map((e: { row: number }) => e.row)).toEqual([3, 4]);
    expect(body.errors[0].message).toContain('"bimestral" no es válido');
  });

  it.each([
    ['productores', 'nombre,dni_cuil,fecha_incorporacion\nX,99999999901,31/12/2026', 'AAAA-MM-DD'],
    ['productores', 'nombre,dni_cuil,fecha_incorporacion\nX,99999999901,2026-02-31', 'fecha_incorporacion'],
    ['asegurados', 'nombre,dni_cuil,productor_dni_cuil,fecha_nacimiento\nX,99999999901,1,2090-01-01', 'fecha futura'],
    ['bienes', 'id,tipo,asegurado_dni_cuil\nabc,automotor,1', 'identificador'],
    ['bienes', 'tipo,asegurado_dni_cuil,suma_asegurada\nautomotor,1,mil', 'suma_asegurada'],
    ['cuotas', 'numero_cuota,importe,fecha_vencimiento,poliza_numero\n1,,2026-01-01,1', 'importe es obligatorio'],
    ['siniestros', 'tipo,fecha_ocurrencia,hora_ocurrencia,asegurado_dni_cuil,productor_dni_cuil,compania_nombre\nrobo,2090-01-01,25:00,1,1,1', 'hora_ocurrencia'],
  ])('%s: explica qué dato está mal', async (entidad, csv, esperado) => {
    const { body } = await importar(entidad, csv).expect(201);
    expect(body.inserted).toBe(0);
    expect(body.errors).toHaveLength(1);
    expect(body.errors[0].message).toContain(esperado);
  });

  it('cuotas: omite las que la póliza ya tiene, aunque el archivo no traiga el id', async () => {
    const [encabezado, ...filas] = (await exportar('cuotas')).split('\r\n').filter(Boolean);
    const sinId = [encabezado, ...filas].map((f) => f.slice(f.indexOf(',') + 1)).join('\n');
    const { body } = await importar('cuotas', sinId).expect(201);
    expect(body).toEqual({ inserted: 0, skipped: filas.length, errors: [] });
  });

  it('400 — sin archivo', async () => {
    const { body } = await request(app.getHttpServer()).post('/api/import/companias').set('Authorization', `Bearer ${token}`).expect(400);
    expect(body.message).toBe('Falta el archivo CSV.');
  });
});
