import { EntityManager, IsNull, MoreThan, Not } from 'typeorm';
import { BienAsegurado } from '../database/entities/bien-asegurado.entity';
import { Endoso } from '../database/entities/endoso.entity';
import { Poliza } from '../database/entities/poliza.entity';

/**
 * Guarda un endoso y aplica lo que modifica: el importe pasa a ser la cuota vigente de la
 * póliza y la suma asegurada, la del bien.
 * Un endoso cargado fuera de orden no pisa los valores de otro con fecha de emisión posterior.
 */
export function guardarEndoso(manager: EntityManager, endoso: Endoso): Promise<Endoso> {
  return manager.transaction(async (tx) => {
    const guardado = await tx.save(Endoso, endoso);
    const polizaId = guardado.poliza.id;

    const esElUltimo = async (campo: 'importeActualizado' | 'sumaAseguradaActualizada') =>
      !(await tx.exists(Endoso, {
        where: { poliza: { id: polizaId }, fechaEmision: MoreThan(guardado.fechaEmision), [campo]: Not(IsNull()) },
      }));

    if (guardado.importeActualizado !== null && (await esElUltimo('importeActualizado'))) {
      guardado.poliza.importeCuotaVigente = guardado.importeActualizado;
      await tx.update(Poliza, polizaId, { importeCuotaVigente: guardado.importeActualizado });
    }

    if (guardado.sumaAseguradaActualizada !== null && (await esElUltimo('sumaAseguradaActualizada'))) {
      const { bien } = await tx.findOneOrFail(Poliza, { where: { id: polizaId }, relations: ['bien'] });
      await tx.update(BienAsegurado, bien.id, { sumaAsegurada: guardado.sumaAseguradaActualizada });
    }
    return guardado;
  });
}
