import { MigrationInterface, QueryRunner } from 'typeorm';

/** Permite vincular documentos a un endoso */
export class DocumentosDeEndosos1000000000003 implements MigrationInterface {
  name = 'DocumentosDeEndosos1000000000003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const columna of ['tipo', 'entidad_vinculada']) {
      // Las bases creadas con `synchronize` llaman distinto a estos tipos: se toma el que usa la columna
      const [{ udt_name: tipo }] = await queryRunner.query(
        `SELECT udt_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'documentos' AND column_name = $1`,
        [columna],
      );
      await queryRunner.query(`ALTER TYPE "${tipo}" ADD VALUE IF NOT EXISTS 'endoso'`);
    }
    await queryRunner.query(`ALTER TABLE "documentos" ADD COLUMN IF NOT EXISTS "endoso_id" UUID REFERENCES "endosos"("id") ON DELETE SET NULL`);
  }

  /** PostgreSQL no permite quitar valores de un enum: 'endoso' queda sin uso */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "documentos" DROP COLUMN IF EXISTS "endoso_id"`);
  }
}
