import { EstadoCuota, EstadoPoliza } from '@gestion-pas/types';
import { Cuota } from '../database/entities/cuota.entity';
import { Poliza } from '../database/entities/poliza.entity';
import { Reclamo } from '../database/entities/reclamo.entity';
import { Siniestro } from '../database/entities/siniestro.entity';

export interface DatosGraficos {
  polizas: Poliza[];
  cuotas: Cuota[];
  siniestros: Siniestro[];
  reclamos: Reclamo[];
  hoy: string;
  // el organizador compara productores, el productor tipos de bien
  porProductor: boolean;
}

const dia = (fecha: Date) => String(fecha).slice(0, 10);
const mesDe = (fecha: Date) => dia(fecha).slice(0, 7);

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

// arma los datos para los graficos de reportes
export function armarGraficos({ polizas, cuotas, siniestros, reclamos, hoy, porProductor }: DatosGraficos) {
  const cobrada = (c: Cuota) => c.estado === EstadoCuota.PAGADA;
  // pendiente con fecha pasada tambien cuenta como impaga
  const porVencer = (c: Cuota) => c.estado === EstadoCuota.PENDIENTE && dia(c.fechaVencimiento) >= hoy;
  const sinCobrar = (c: Cuota) => !cobrada(c) && !porVencer(c);

  const activas = polizas.filter((p) => p.estado === EstadoPoliza.ACTIVA);
  const companias = [...new Map(
    [...polizas, ...siniestros].map((x): [string, string] => [x.compania.id, x.compania.nombre]),
  )].sort((a, b) => a[1].localeCompare(b[1], 'es'));
  const grupo = (p: Poliza) => (porProductor ? p.productor.nombre : p.bien.tipo);

  return {
    // cuotas por mes
    cobranza: rangoMeses(hoy, 8, 3).map((mes) => {
      const delMes = cuotas.filter((c) => mesDe(c.fechaVencimiento) === mes);
      return {
        mes,
        cobrada: sumar(delMes.filter(cobrada), (c) => c.importe),
        porVencer: sumar(delMes.filter(porVencer), (c) => c.importe),
        sinCobrar: sumar(delMes.filter(sinCobrar), (c) => c.importe),
      };
    }),

    // cuotas por modalidad de pago
    modalidades: [...new Set(cuotas.map((c) => c.poliza.modalidadPago))]
      .map((modalidad) => {
        const propias = cuotas.filter((c) => c.poliza.modalidadPago === modalidad);
        return { modalidad, cobradas: propias.filter(cobrada).length, sinCobrar: propias.filter(sinCobrar).length };
      })
      .filter((m) => m.cobradas + m.sinCobrar > 0)
      .sort((a, b) => b.cobradas / (b.cobradas + b.sinCobrar) - a.cobradas / (a.cobradas + a.sinCobrar)),

    // polizas y siniestros por compañia
    companias: companias
      .map(([id, nombre]) => ({
        id,
        nombre,
        polizas: polizas.filter((p) => p.compania.id === id).length,
        siniestros: siniestros.filter((s) => s.compania.id === id).length,
      }))
      .sort((a, b) => b.polizas - a.polizas || b.siniestros - a.siniestros),

    // volumen por productor y compañia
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

    // siniestros y reclamos del ultimo año
    tramites: rangoMeses(hoy, 11, 0).map((mes) => ({
      mes,
      siniestros: siniestros.filter((s) => mesDe(s.fechaOcurrencia) === mes).length,
      reclamos: reclamos.filter((r) => mesDe(r.fechaApertura) === mes).length,
    })),

    // zonas dañadas
    zonas: [...contarPor(siniestros.flatMap((s) => s.zonasAfectadas ?? []), (z) => z)]
      .map(([zona, cantidad]) => ({ zona, cantidad }))
      .sort((a, b) => b.cantidad - a.cantidad),

    // suma asegurada contra siniestros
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
