import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import { Between, EntityManager, In } from 'typeorm';
import { EstadoCuota, EstadoPoliza, UserStatus } from '@gestion-pas/types';
import { hoyISO, hoyMasDiasISO, sumarDiasISO } from '../common/fechas';
import { Cuota } from '../database/entities/cuota.entity';
import { Notificacion, TipoNotificacion } from '../database/entities/notificacion.entity';
import { Poliza } from '../database/entities/poliza.entity';
import { Usuario } from '../database/entities/usuario.entity';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { actualizarVencidos } from './actualizar-vencidos';

const DIAS_AVISO_CUOTA = 5;
const DIAS_AVISO_POLIZA = 30;
/** No se avisa de lo que venció hace más de estos días */
const DIAS_HACIA_ATRAS = 60;
const CADA_HORA = 60 * 60 * 1000;

type Destinatario = 'asegurado' | 'productor';
interface Aviso {
  tipo: TipoNotificacion;
  poliza: Poliza;
  para: Destinatario[];
  /** Identifica al aviso: no se repite uno con el mismo título para la misma persona y póliza */
  titulo: string;
  subtitulo: string;
}

const dia = (fecha: Date | string) => String(fecha).slice(0, 10);
const ddmmaaaa = (fecha: Date | string) => dia(fecha).split('-').reverse().join('/');
const pesos = (n: number) => `$${Number(n).toLocaleString('es-AR')}`;

/** Avisa a asegurados y productores de las cuotas y las pólizas que vencen */
@Injectable()
export class VencimientosService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(VencimientosService.name);
  private intervalo?: NodeJS.Timeout;

  constructor(
    @InjectEntityManager() private readonly manager: EntityManager,
    private readonly notificaciones: NotificacionesService,
  ) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV === 'test') return; // los tests lo llaman cuando lo necesitan
    const correr = () => this.avisar().catch((err) => this.logger.error('No se pudieron generar los avisos', err));
    void correr();
    this.intervalo = setInterval(correr, CADA_HORA);
  }

  onApplicationShutdown() {
    clearInterval(this.intervalo);
  }

  /** Genera los avisos que falten y devuelve cuántos envió */
  async avisar(): Promise<number> {
    await actualizarVencidos(this.manager);

    const avisos = [...(await this.avisosDeCuotas()), ...(await this.avisosDePolizas())];
    if (avisos.length === 0) return 0;

    const usuarios = await this.manager.find(Usuario, {
      where: { estado: UserStatus.ACTIVO },
      relations: ['asegurado', 'productor'],
    });
    const enviados = await this.manager.find(Notificacion, {
      where: { tipo: In([...new Set(avisos.map((a) => a.tipo))]) },
      relations: ['destinatario'],
    });
    const clave = (usuarioId: string, href: string, titulo: string) => `${usuarioId} ${href} ${titulo}`;
    const yaEnviados = new Set(enviados.map((n) => clave(n.destinatario.id, n.href, n.titulo)));

    let cantidad = 0;
    for (const { tipo, poliza, para, titulo, subtitulo } of avisos) {
      const href = `/polizas/${poliza.id}`;
      const destinatarios = usuarios.filter((u) => para.some((rol) => u[rol] && u[rol].id === poliza[rol].id));
      for (const usuario of destinatarios) {
        if (yaEnviados.has(clave(usuario.id, href, titulo))) continue;
        await this.notificaciones.crear(usuario, tipo, titulo, subtitulo, href);
        cantidad++;
      }
    }
    return cantidad;
  }

  private async avisosDeCuotas(): Promise<Aviso[]> {
    const hoy = hoyISO();
    const cuotas = await this.manager.find(Cuota, {
      where: {
        estado: In([EstadoCuota.PENDIENTE, EstadoCuota.VENCIDA, EstadoCuota.RECHAZADA]),
        fechaVencimiento: Between(hoyMasDiasISO(-DIAS_HACIA_ATRAS), hoyMasDiasISO(DIAS_AVISO_CUOTA)) as unknown as Date,
        poliza: { estado: EstadoPoliza.ACTIVA },
      },
      relations: ['poliza', 'poliza.asegurado', 'poliza.productor', 'poliza.compania'],
      order: { fechaVencimiento: 'ASC' },
    });

    return cuotas.map(({ numeroCuota, importe, estado, fechaVencimiento, poliza }): Aviso => {
      const vence = ddmmaaaa(fechaVencimiento);
      const detalle = `Póliza ${poliza.numeroPoliza}, de ${poliza.asegurado.nombre}. ${pesos(importe)}`;

      if (estado === EstadoCuota.PENDIENTE) {
        return { tipo: 'cuota_por_vencer', poliza, para: ['asegurado'], titulo: `La cuota ${numeroCuota} vence el ${vence}`, subtitulo: detalle };
      }
      if (estado === EstadoCuota.VENCIDA) {
        return { tipo: 'cuota_impaga', poliza, para: ['asegurado', 'productor'], titulo: `La cuota ${numeroCuota} venció el ${vence} sin pagarse`, subtitulo: detalle };
      }
      // La gracia de la compañía corre ante un rechazo de pago
      const { periodoDGraciaDias: gracia, nombre: compania } = poliza.compania;
      const limite = gracia === null ? null : sumarDiasISO(dia(fechaVencimiento), gracia);
      if (limite && limite < hoy) {
        return {
          tipo: 'fin_gracia', poliza, para: ['productor'],
          titulo: `Terminó la gracia de la cuota ${numeroCuota} del ${vence}`,
          subtitulo: `${detalle}. ${compania} daba ${gracia} días, hasta el ${ddmmaaaa(limite)}`,
        };
      }
      return {
        tipo: 'cuota_impaga', poliza, para: ['asegurado', 'productor'],
        titulo: `Se rechazó el pago de la cuota ${numeroCuota} del ${vence}`,
        subtitulo: limite ? `${detalle}. Hay tiempo de pagarla hasta el ${ddmmaaaa(limite)}` : detalle,
      };
    });
  }

  private async avisosDePolizas(): Promise<Aviso[]> {
    const hoy = hoyISO();
    const polizas = await this.manager.find(Poliza, {
      where: {
        estado: In([EstadoPoliza.ACTIVA, EstadoPoliza.SUSPENDIDA]),
        vigenciaFin: Between(hoyMasDiasISO(-DIAS_HACIA_ATRAS), hoyMasDiasISO(DIAS_AVISO_POLIZA)) as unknown as Date,
      },
      relations: ['asegurado', 'productor', 'compania'],
      order: { vigenciaFin: 'ASC' },
    });

    return polizas
      .filter((p) => p.estado === EstadoPoliza.ACTIVA || dia(p.vigenciaFin) < hoy)
      .map((poliza): Aviso => {
        const vencida = dia(poliza.vigenciaFin) < hoy;
        const fin = ddmmaaaa(poliza.vigenciaFin);
        return {
          tipo: vencida ? 'poliza_vencida' : 'poliza_por_vencer',
          poliza,
          para: ['asegurado', 'productor'],
          titulo: vencida ? `La póliza ${poliza.numeroPoliza} venció el ${fin}` : `La póliza ${poliza.numeroPoliza} vence el ${fin}`,
          subtitulo: `De ${poliza.asegurado.nombre}, en ${poliza.compania.nombre}${vencida ? '. Quedó suspendida hasta que se renueve' : ''}`,
        };
      });
  }
}
