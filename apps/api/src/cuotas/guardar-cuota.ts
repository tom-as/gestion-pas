import { ConflictException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Cuota } from '../database/entities/cuota.entity';
import { Poliza } from '../database/entities/poliza.entity';

/**
 * Guarda una cuota nueva si la póliza no la tiene todavía.
 * Al renovar, la numeración vuelve a empezar en la misma póliza: por eso un número repetido
 * solo se rechaza cuando los vencimientos están a menos de tres meses.
 */
export function guardarCuota(manager: EntityManager, cuota: Cuota): Promise<Cuota> {
  return manager.transaction(async (tx) => {
    // Bloquea la póliza para que dos altas simultáneas no pasen el control a la vez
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
