import { EstadoCuota, EstadoPoliza } from '@gestion-pas/types';
import { Cuota } from '../database/entities/cuota.entity';
import { Poliza } from '../database/entities/poliza.entity';
import { Reclamo } from '../database/entities/reclamo.entity';
import { Siniestro } from '../database/entities/siniestro.entity';

export interface DatosGraficos {
  /** Con asegurado, bien, productor y compania */
  polizas: Poliza[];
  /** Con poliza */
  cuotas: Cuota[];
  /** Con bien y compania */
  siniestros: Siniestro[];
  reclamos: Reclamo[];
  /** 'YYYY-MM-DD' */
  hoy: string;
  /** El organizador compara productores; un productor, sus tipos de bien */
  porProductor: boolean;
}

/** Las columnas `date` llegan de PostgreSQL como 'YYYY-MM-DD' aunque la entidad las declare Date */
const dia = (fecha: Date) => String(fecha).slice(0, 10);
const mesDe = (fecha: Date) => dia(fecha).slice(0, 7);

/** Meses 'YYYY-MM' desde `atras` meses antes de hoy hasta `adelante` meses después */
function rangoMeses(hoy: string, atras: number, adelante: number): string[] {
  const [anio, mes] = hoy.split('-').map(Number);
  return Array.from({ length: atras + adelante + 1 }, (_, i) =>
    new Date(Date.UTC(anio, mes - 1 - atras + i, 1)).toISOString().slice(0, 7));
}

const sumar = <T>(lista: T[], valor: (x: T) => number | string) => lista.reduce((s, x) => s + Number(valor(x)), 0);

function contarPor<T>(lista: T[], clave: (x: T) => string): Map<string, number> {
  const cuenta = new Map<string, number>();
  for (const x of lista) cuenta.set(clave(x), (cuenta.get(clave(x)) ?? 0) + 1);
  return cuenta;
}

const ocurridoEn = (p: Poliza, s: Siniestro) =>
  s.bien.id === p.bien.id && s.compania.id === p.compania.id
  && dia(p.vigenciaInicio) <= dia(s.fechaOcurrencia) && dia(s.fechaOcurrencia) <= dia(p.vigenciaFin);

/** Cruza pólizas, cuotas, bienes, siniestros, reclamos, compañías y productores para los gráficos de Reportes */
export function armarGraficos({ polizas, cuotas, siniestros, reclamos, hoy, porProductor }: DatosGraficos) {
  const cobrada = (c: Cuota) => c.estado === EstadoCuota.PAGADA;
  // Una pendiente con la fecha pasada también está sin cobrar
  const porVencer = (c: Cuota) => c.estado === EstadoCuota.PENDIENTE && dia(c.fechaVencimiento) >= hoy;
  const sinCobrar = (c: Cuota) => !cobrada(c) && !porVencer(c);

  const activas = polizas.filter((p) => p.estado === EstadoPoliza.ACTIVA);
  const companias = [...new Map(
    [...polizas, ...siniestros].map((x): [string, string] => [x.compania.id, x.compania.nombre]),
  )].sort((a, b) => a[1].localeCompare(b[1], 'es'));
  const grupo = (p: Poliza) => (porProductor ? p.productor.nombre : p.bien.tipo);

  return {
    /** Cuotas por mes de vencimiento */
    cobranza: rangoMeses(hoy, 8, 3).map((mes) => {
      const delMes = cuotas.filter((c) => mesDe(c.fechaVencimiento) === mes);
      return {
        mes,
        cobrada: sumar(delMes.filter(cobrada), (c) => c.importe),
        porVencer: sumar(delMes.filter(porVencer), (c) => c.importe),
        sinCobrar: sumar(delMes.filter(sinCobrar), (c) => c.importe),
      };
    }),

    /** Cuotas × modalidad de pago de su póliza, sin contar las que todavía no vencen */
    modalidades: [...new Set(cuotas.map((c) => c.poliza.modalidadPago))]
      .map((modalidad) => {
        const propias = cuotas.filter((c) => c.poliza.modalidadPago === modalidad);
        return { modalidad, cobradas: propias.filter(cobrada).length, sinCobrar: propias.filter(sinCobrar).length };
      })
      .filter((m) => m.cobradas + m.sinCobrar > 0)
      .sort((a, b) => b.cobradas / (b.cobradas + b.sinCobrar) - a.cobradas / (a.cobradas + a.sinCobrar)),

    /** Pólizas × siniestros por compañía */
    companias: companias
      .map(([id, nombre]) => ({
        id,
        nombre,
        polizas: polizas.filter((p) => p.compania.id === id).length,
        siniestros: siniestros.filter((s) => s.compania.id === id).length,
      }))
      .sort((a, b) => b.polizas - a.polizas || b.siniestros - a.siniestros),

    /** Volumen mensual de las pólizas activas: productor (o tipo de bien) × compañía */
    volumen: {
      porProductor,
      companias: companias.map(([, nombre]) => nombre),
      filas: [...new Set(activas.map(grupo))]
        .map((nombre) => ({
          nombre,
          importes: companias.map(([id]) =>
            sumar(activas.filter((p) => grupo(p) === nombre && p.compania.id === id), (p) => p.importeCuotaVigente)),
        }))
        .sort((a, b) => sumar(b.importes, Number) - sumar(a.importes, Number)),
    },

    /** Siniestros y reclamos por mes, último año */
    tramites: rangoMeses(hoy, 11, 0).map((mes) => ({
      mes,
      siniestros: siniestros.filter((s) => mesDe(s.fechaOcurrencia) === mes).length,
      reclamos: reclamos.filter((r) => mesDe(r.fechaApertura) === mes).length,
    })),

    /** Zonas del vehículo marcadas en los siniestros */
    zonas: [...contarPor(siniestros.flatMap((s) => s.zonasAfectadas ?? []), (z) => z)]
      .map(([zona, cantidad]) => ({ zona, cantidad }))
      .sort((a, b) => b.cantidad - a.cantidad),

    /** Póliza activa × suma asegurada del bien × siniestros durante su vigencia */
    polizas: activas
      .filter((p) => p.bien.sumaAsegurada !== null)
      .map((p) => ({
        id: p.id,
        numeroPoliza: p.numeroPoliza,
        asegurado: p.asegurado.nombre,
        bien: { tipo: p.bien.tipo, marca: p.bien.marca, modelo: p.bien.modelo },
        sumaAsegurada: Number(p.bien.sumaAsegurada),
        cuota: Number(p.importeCuotaVigente),
        siniestros: siniestros.filter((s) => ocurridoEn(p, s)).length,
      })),
  };
}
