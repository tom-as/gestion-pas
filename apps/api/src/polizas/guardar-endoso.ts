import { EntityManager, IsNull, MoreThan, Not } from 'typeorm';
import { Endoso } from '../database/entities/endoso.entity';
import { Poliza } from '../database/entities/poliza.entity';

/**
 * Guarda un endoso y, si trae un importe nuevo, lo aplica como cuota vigente de la póliza.
 * Un endoso cargado fuera de orden no pisa el importe de otro con fecha de emisión posterior.
 */
export function guardarEndoso(manager: EntityManager, endoso: Endoso): Promise<Endoso> {
  return manager.transaction(async (tx) => {
    const guardado = await tx.save(Endoso, endoso);

    if (guardado.importeActualizado !== null) {
      const hayPosterior = await tx.exists(Endoso, {
        where: {
          poliza: { id: guardado.poliza.id },
          fechaEmision: MoreThan(guardado.fechaEmision),
          importeActualizado: Not(IsNull()),
        },
      });
      if (!hayPosterior) {
        guardado.poliza.importeCuotaVigente = guardado.importeActualizado;
        await tx.update(Poliza, guardado.poliza.id, {
          importeCuotaVigente: guardado.importeActualizado,
        });
      }
    }
    return guardado;
  });
}
