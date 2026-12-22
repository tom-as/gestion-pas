import { EntityManager, LessThan } from 'typeorm';
import { EstadoCuota, EstadoPoliza } from '@gestion-pas/types';
import { hoyISO } from '../common/fechas';
import { Cuota } from '../database/entities/cuota.entity';
import { Poliza } from '../database/entities/poliza.entity';

/**
 * Pone al día los estados que dependen de la fecha: la póliza ACTIVA con la vigencia terminada pasa a
 * SUSPENDIDA y la cuota PENDIENTE con la fecha pasada, a VENCIDA.
 * Se llama antes de leer, así los estados son correctos aunque la tarea periódica no haya corrido.
 */
export async function actualizarVencidos(manager: EntityManager): Promise<void> {
  // Las columnas `date` se comparan como 'YYYY-MM-DD', sin hora
  const antesDeHoy = LessThan(hoyISO()) as unknown as Date;
  await manager.update(Poliza, { estado: EstadoPoliza.ACTIVA, vigenciaFin: antesDeHoy }, { estado: EstadoPoliza.SUSPENDIDA });
  await manager.update(Cuota, { estado: EstadoCuota.PENDIENTE, fechaVencimiento: antesDeHoy }, { estado: EstadoCuota.VENCIDA });
}
