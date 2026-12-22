import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Tablas de comentarios, notificaciones y tokens de dispositivos.
 * Usa IF NOT EXISTS porque las bases de desarrollo (synchronize) ya las tienen.
 */
export class ComentariosYNotificaciones1000000000001 implements MigrationInterface {
  name = 'ComentariosYNotificaciones1000000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "comentarios_reclamo" (
        "id"         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "texto"      TEXT        NOT NULL,
        "creado_en"  TIMESTAMPTZ NOT NULL DEFAULT now(),
        "reclamo_id" UUID        NOT NULL REFERENCES "reclamos"("id") ON DELETE CASCADE,
        "autor_id"   UUID        NOT NULL REFERENCES "usuarios"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "comentarios_siniestro" (
        "id"           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "texto"        TEXT        NOT NULL,
        "creado_en"    TIMESTAMPTZ NOT NULL DEFAULT now(),
        "siniestro_id" UUID        NOT NULL REFERENCES "siniestros"("id") ON DELETE CASCADE,
        "autor_id"     UUID        NOT NULL REFERENCES "usuarios"("id")   ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "notificaciones" (
        "id"              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "tipo"            VARCHAR(50)  NOT NULL,
        "titulo"          VARCHAR(300) NOT NULL,
        "subtitulo"       VARCHAR(300),
        "href"            VARCHAR(300) NOT NULL,
        "leida"           BOOLEAN      NOT NULL DEFAULT false,
        "creada_en"       TIMESTAMPTZ  NOT NULL DEFAULT now(),
        "destinatario_id" UUID         NOT NULL REFERENCES "usuarios"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "device_tokens" (
        "id"             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "token"          VARCHAR(200) NOT NULL UNIQUE,
        "creado_en"      TIMESTAMPTZ  NOT NULL DEFAULT now(),
        "actualizado_en" TIMESTAMPTZ  NOT NULL DEFAULT now(),
        "usuario_id"     UUID         NOT NULL REFERENCES "usuarios"("id") ON DELETE CASCADE
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "device_tokens"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notificaciones"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "comentarios_siniestro"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "comentarios_reclamo"`);
  }
}
