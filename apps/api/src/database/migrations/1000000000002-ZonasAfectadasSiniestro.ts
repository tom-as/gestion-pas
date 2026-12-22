import { MigrationInterface, QueryRunner } from 'typeorm';

export class ZonasAfectadasSiniestro1000000000002 implements MigrationInterface {
  name = 'ZonasAfectadasSiniestro1000000000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "siniestros" ADD COLUMN IF NOT EXISTS "zonas_afectadas" TEXT[]`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "siniestros" DROP COLUMN IF EXISTS "zonas_afectadas"`);
  }
}
