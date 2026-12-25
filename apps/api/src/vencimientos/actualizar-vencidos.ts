import { EntityManager, LessThan } from 'typeorm';
import { EstadoCuota, EstadoPoliza } from '@gestion-pas/types';
import { hoyISO } from '../common/fechas';
import { Cuota } from '../database/entities/cuota.entity';
import { Poliza } from '../database/entities/poliza.entity';

// suspende las polizas vencidas y marca las cuotas vencidas. Se llama antes de listar
export async function actualizarVencidos(manager: EntityManager): Promise<void> {
  const antesDeHoy = LessThan(hoyISO()) as unknown as Date;
  await manager.update(Poliza, { estado: EstadoPoliza.ACTIVA, vigenciaFin: antesDeHoy }, { estado: EstadoPoliza.SUSPENDIDA });
  await manager.update(Cuota, { estado: EstadoCuota.PENDIENTE, fechaVencimiento: antesDeHoy }, { estado: EstadoCuota.VENCIDA });
}
