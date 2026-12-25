import { ConflictException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Cuota } from '../database/entities/cuota.entity';
import { Poliza } from '../database/entities/poliza.entity';

// al renovar se vuelve a la cuota 1, por eso solo es repetida si los vencimientos estan
// cerca (menos de 3 meses)
export function guardarCuota(manager: EntityManager, cuota: Cuota): Promise<Cuota> {
  return manager.transaction(async (tx) => {
    // bloqueo la poliza por si cargan dos cuotas a la vez
    await tx.findOneOrFail(Poliza, { where: { id: cuota.poliza.id }, lock: { mode: 'pessimistic_write' } });

    const repetida = await tx
      .createQueryBuilder(Cuota, 'c')
      .where('c.poliza_id = :poliza AND c.numeroCuota = :numero', { poliza: cuota.poliza.id, numero: cuota.numeroCuota })
      .andWhere(`c.fechaVencimiento > CAST(:vence AS date) - INTERVAL '3 months'`)
      .andWhere(`c.fechaVencimiento < CAST(:vence AS date) + INTERVAL '3 months'`)
      .setParameter('vence', cuota.fechaVencimiento.toISOString().slice(0, 10))
      .getExists();
    if (repetida) throw new ConflictException(`La póliza ya tiene cargada la cuota ${cuota.numeroCuota} de este período`);

    return tx.save(Cuota, cuota);
  });
}
