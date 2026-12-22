/**
 * Tests de integración — PDF adjunto a un endoso
 */
import { existsSync, readdirSync, unlinkSync } from 'fs';
import { join } from 'path';
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { UPLOADS_DIR } from '../src/documentos/archivos';
import { createTestApp, getAseguradoToken, getOrganizerToken, getProductorToken } from './test-app.helper';

const PDF = Buffer.from('%PDF-1.4\n%%EOF');

describe('Documentos de endosos (e2e)', () => {
  let app: INestApplication;
  let organizador: string;
  let productor: string; // Leandro
  let asegurado: string; // Carlos, cliente de Leandro
  let endosoPropio: string;
  let endosoAjeno: string;
  const creados: { id: string; archivoUrl: string }[] = [];

  const get = (token: string, url: string) => request(app.getHttpServer()).get(url).set('Authorization', `Bearer ${token}`);
  const subir = (token: string, entidadId: string, contentType = 'application/pdf') =>
    request(app.getHttpServer()).post('/api/documentos/archivo').set('Authorization', `Bearer ${token}`)
      .field({ tipo: 'endoso', entidadVinculada: 'endoso', entidadId })
      .attach('archivo', PDF, { filename: 'endoso.pdf', contentType });

  beforeAll(async () => {
    app = await createTestApp();
    organizador = await getOrganizerToken(app);
    productor = await getProductorToken(app);
    asegurado = await getAseguradoToken(app);
    const { body: polizas } = await get(organizador, '/api/polizas');
    const endosoDe = async (numero: string) => {
      const { id } = polizas.find((p: { numeroPoliza: string }) => p.numeroPoliza === numero);
      return (await get(organizador, `/api/polizas/${id}/endosos`)).body[0].id as string;
    };
    endosoPropio = await endosoDe('FP-2025-00001'); // Carlos, con Leandro
    endosoAjeno = await endosoDe('SC-2025-00099'); // de la cartera de Sofía
  });

  afterAll(async () => {
    for (const { id, archivoUrl } of creados) {
      await app.get(DataSource).query('DELETE FROM documentos WHERE id = $1', [id]);
      const ruta = join(UPLOADS_DIR, archivoUrl.split('/').pop()!);
      if (existsSync(ruta)) unlinkSync(ruta);
    }
    await app.close();
  });

  it('el productor adjunta el PDF y su asegurado lo ve y lo descarga', async () => {
    const { body: doc } = await subir(productor, endosoPropio).expect(201);
    creados.push(doc);

    const { body: lista } = await get(asegurado, `/api/documentos?entidad=endoso&entidadId=${endosoPropio}`).expect(200);
    expect(lista.map((d: { id: string }) => d.id)).toContain(doc.id);
    const archivo = await get(asegurado, doc.archivoUrl).expect(200).expect('Content-Type', /pdf/);
    expect(archivo.body.equals(PDF)).toBe(true);
  });

  it('nadie accede a los endosos de otra cartera', async () => {
    const { body: doc } = await subir(organizador, endosoAjeno).expect(201);
    creados.push(doc);
    for (const token of [productor, asegurado]) {
      await get(token, `/api/documentos?entidad=endoso&entidadId=${endosoAjeno}`).expect(403);
      await get(token, doc.archivoUrl).expect(403);
    }
    await subir(productor, endosoAjeno).expect(403);
  });

  it('rechaza lo que no es PDF y al asegurado, sin dejar archivos en disco', async () => {
    const antes = readdirSync(UPLOADS_DIR).length;
    await subir(productor, endosoPropio, 'image/png').expect(400);
    await subir(asegurado, endosoPropio).expect(403);
    expect(readdirSync(UPLOADS_DIR)).toHaveLength(antes);
  });
});
