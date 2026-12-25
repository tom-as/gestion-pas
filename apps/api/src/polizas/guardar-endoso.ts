import { EntityManager, IsNull, MoreThan, Not } from 'typeorm';
import { BienAsegurado } from '../database/entities/bien-asegurado.entity';
import { Endoso } from '../database/entities/endoso.entity';
import { Poliza } from '../database/entities/poliza.entity';

// guarda el endoso y actualiza la cuota y la suma asegurada. Si hay uno con fecha
// posterior no lo pisa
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
