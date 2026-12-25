import { MigrationInterface, QueryRunner } from 'typeorm';

export class DocumentosDeEndosos1000000000003 implements MigrationInterface {
  name = 'DocumentosDeEndosos1000000000003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const columna of ['tipo', 'entidad_vinculada']) {
      // el nombre del enum cambia segun como se creo la base
      const [{ udt_name: tipo }] = await queryRunner.query(
        `SELECT udt_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'documentos' AND column_name = $1`,
        [columna],
      );
      await queryRunner.query(`ALTER TYPE "${tipo}" ADD VALUE IF NOT EXISTS 'endoso'`);
    }
    await queryRunner.query(`ALTER TABLE "documentos" ADD COLUMN IF NOT EXISTS "endoso_id" UUID REFERENCES "endosos"("id") ON DELETE SET NULL`);
  }

  // postgres no deja sacar valores de un enum, queda sin usar
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "documentos" DROP COLUMN IF EXISTS "endoso_id"`);
  }
}
