/**
 * Tests de integración — alta de usuarios, activación y contraseñas.
 * Crea un asegurado propio y lo elimina al terminar (su usuario se borra en cascada).
 */
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { createTestApp, getAseguradoToken, getOrganizerToken, getProductorToken } from './test-app.helper';

describe('Usuarios y contraseñas (e2e)', () => {
  let app: INestApplication;
  let organizador: string;
  let aseguradoId: string;
  let usuarioId: string;
  const email = `usuario-e2e-${Date.now()}@ejemplo.com`;

  const http = (metodo: 'get' | 'post' | 'patch', token: string, url: string) =>
    request(app.getHttpServer())[metodo](`/api${url}`).set('Authorization', `Bearer ${token}`);
  const login = (password: string, identificadorAcceso = email) =>
    request(app.getHttpServer()).post('/api/auth/login').send({ identificadorAcceso, password });

  beforeAll(async () => {
    app = await createTestApp();
    organizador = await getOrganizerToken(app);
    const { body: [productor] } = await http('get', organizador, '/productores');
    const res = await http('post', organizador, '/asegurados')
      .send({ nombre: 'Usuario E2E', dniCuil: String(Date.now()).slice(-9), productorId: productor.id }).expect(201);
    aseguradoId = res.body.id;
  });

  afterAll(async () => {
    await app.get(DataSource).query('DELETE FROM asegurados WHERE id = $1', [aseguradoId]);
    await app.close();
  });

  it('el organizador da acceso y la persona entra; la contraseña no sale en la respuesta', async () => {
    const alta = { identificadorAcceso: ` ${email.toUpperCase()} `, password: 'provisoria1', perfil: 'asegurado', entidadId: aseguradoId };
    const { body } = await http('post', organizador, '/auth/users').send(alta).expect(201);
    usuarioId = body.id;
    expect(body).toEqual({ id: usuarioId, identificadorAcceso: email, perfil: 'asegurado', estado: 'activo', ultimaSesion: null, entidadId: aseguradoId });

    const sesion = await login('provisoria1').expect(200);
    expect(sesion.body.aseguradoId).toBe(aseguradoId);
    const { body: usuarios } = await http('get', organizador, `/auth/users?entidadId=${aseguradoId}`).expect(200);
    expect(usuarios).toHaveLength(1);
    expect(usuarios[0].ultimaSesion).not.toBeNull();
    expect(JSON.stringify(usuarios)).not.toContain('credencial');
  });

  it('409 — email en uso o persona que ya tiene usuario; 400 y 404 — sin entidad o inexistente', async () => {
    const alta = { password: 'provisoria1', perfil: 'asegurado', entidadId: aseguradoId };
    await http('post', organizador, '/auth/users').send({ ...alta, identificadorAcceso: email }).expect(409);
    await http('post', organizador, '/auth/users').send({ ...alta, identificadorAcceso: `otro-${email}` }).expect(409);
    await http('post', organizador, '/auth/users').send({ ...alta, identificadorAcceso: `otro-${email}`, entidadId: undefined }).expect(400);
    await http('post', organizador, '/auth/users').send({ ...alta, identificadorAcceso: `otro-${email}`, entidadId: usuarioId }).expect(404);
  });

  it('403 — solo el organizador administra usuarios', async () => {
    for (const token of [await getProductorToken(app), await getAseguradoToken(app)]) {
      await http('get', token, '/auth/users').expect(403);
      await http('post', token, '/auth/users').send({}).expect(403);
      await http('patch', token, `/auth/users/${usuarioId}/status`).send({ estado: 'inactivo' }).expect(403);
      await http('patch', token, `/auth/users/${usuarioId}/password`).send({ nueva: 'robada123' }).expect(403);
    }
  });

  it('cada uno cambia su contraseña con la actual', async () => {
    const { body: { accessToken } } = await login('provisoria1').expect(200);
    const cambiar = (actual: string, nueva: string) => http('patch', accessToken, '/auth/password').send({ actual, nueva });
    await cambiar('equivocada', 'propia1234').expect(400);
    await cambiar('provisoria1', 'provisoria1').expect(400);
    await cambiar('provisoria1', 'corta').expect(400);
    await cambiar('provisoria1', 'propia1234').expect(204);
    await login('provisoria1').expect(401);
    await login('propia1234').expect(200);
  });

  it('el organizador restablece la contraseña, salvo la de un organizador', async () => {
    await http('patch', organizador, `/auth/users/${usuarioId}/password`).send({ nueva: 'olvidada1' }).expect(204);
    await login('propia1234').expect(401);
    await login('olvidada1').expect(200);
    const { body: yo } = await login('admin1234', 'florencia@gestionpas.com.ar');
    await http('patch', organizador, `/auth/users/${yo.id}/password`).send({ nueva: 'olvidada1' }).expect(403);
    await http('patch', organizador, `/auth/users/${yo.id}/status`).send({ estado: 'inactivo' }).expect(400);
  });

  it('desactivar corta también la sesión abierta; reactivar la devuelve', async () => {
    const { body: { accessToken } } = await login('olvidada1').expect(200);
    const estado = (valor: string) => http('patch', organizador, `/auth/users/${usuarioId}/status`).send({ estado: valor }).expect(200);
    expect((await estado('inactivo')).body.entidadId).toBe(aseguradoId);
    await http('get', accessToken, '/polizas').expect(401);
    expect((await login('olvidada1').expect(401)).body.message).toBe('Usuario inactivo');
    expect((await login('equivocada').expect(401)).body.message).toBe('Credenciales inválidas');
    await estado('activo');
    await http('get', accessToken, '/polizas').expect(200);
  });
});
