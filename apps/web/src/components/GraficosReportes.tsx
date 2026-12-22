import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { etiqueta, nombreBien } from '@/lib/etiquetas';
import { partesFecha } from '@/lib/fechas';
import { formatImporte, importeCorto } from '@/lib/format';
import { nombreZona } from '@/lib/zonas';
import { BarrasPartes, BarrasSeries, Columnas, Dispersion, Grafico, Matriz, type Serie } from './Graficos';
import { Mensaje } from './Pagina';

interface GraficosResp {
  cobranza: { mes: string; cobrada: number; porVencer: number; sinCobrar: number }[];
  modalidades: { modalidad: string | null; cobradas: number; sinCobrar: number }[];
  companias: { id: string; nombre: string; polizas: number; siniestros: number }[];
  volumen: { porProductor: boolean; companias: string[]; filas: { nombre: string; importes: number[] }[] };
  tramites: { mes: string; siniestros: number; reclamos: number }[];
  zonas: { zona: string; cantidad: number }[];
  polizas: { id: string; numeroPoliza: string; asegurado: string; bien: { tipo: string; marca: string | null; modelo: string | null }; sumaAsegurada: number; cuota: number; siniestros: number }[];
}

const COBRANZA: Serie[] = [
  { id: 'cobrada', nombre: 'Cobrado', tono: 'ink' },
  { id: 'porVencer', nombre: 'Por vencer', tono: 'gris' },
  { id: 'sinCobrar', nombre: 'Sin cobrar', tono: 'senal' },
];
const MODALIDADES: Serie[] = [{ id: 'cobradas', nombre: 'Cobradas', tono: 'ink' }, { id: 'sinCobrar', nombre: 'Sin cobrar', tono: 'senal' }];
const COMPANIAS: Serie[] = [{ id: 'polizas', nombre: 'Pólizas', tono: 'ink' }, { id: 'siniestros', nombre: 'Siniestros', tono: 'gris' }];
const TRAMITES: Serie[] = [{ id: 'siniestros', nombre: 'Siniestros', tono: 'ink' }, { id: 'reclamos', nombre: 'Reclamos', tono: 'gris' }];
const POLIZAS: Serie[] = [{ id: 'sin', nombre: 'Sin siniestros', tono: 'ink' }, { id: 'con', nombre: 'Con siniestros en su vigencia', tono: 'senal' }];
const ZONAS: Serie[] = [{ id: 'cantidad', nombre: 'Siniestros', tono: 'ink' }];

function mesDe(mes: string) {
  const { mes: rotulo, anio } = partesFecha(`${mes}-01`);
  return { rotulo, titulo: `${rotulo.charAt(0).toUpperCase()}${rotulo.slice(1)} ${anio}` };
}

export default function GraficosReportes() {
  const { data, isLoading } = useQuery<GraficosResp>({
    queryKey: ['r', 'graficos'],
    queryFn: () => api.get('/reportes/graficos').then((r) => r.data),
  });
  if (isLoading) return <Mensaje>Cargando…</Mensaje>;
  if (!data) return <Mensaje>No se pudieron cargar los gráficos.</Mensaje>;

  const { cobranza, modalidades, companias, volumen, tramites, zonas, polizas } = data;
  const hoy = new Date();
  const mesActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
  const conMes = <T extends { mes: string }>(filas: T[]) => filas.map(({ mes, ...valores }) => ({
    id: mes, ...mesDe(mes), destacada: mes === mesActual, valores: valores as unknown as Record<string, number>,
  }));
  const grupo = (nombre: string) => (volumen.porProductor ? nombre : etiqueta(nombre));

  return (
    <div className="grid gap-x-16 gap-y-14 lg:grid-cols-2">
      <Grafico className="lg:col-span-2" titulo="Cobranza por mes" bajada="Importe de las cuotas según el mes en que vencen" series={COBRANZA}
        vacio={cobranza.every((m) => !(m.cobrada + m.porVencer + m.sinCobrar)) && 'Sin cuotas en estos meses.'}
        tabla={{ columnas: ['Mes', 'Cobrado', 'Por vencer', 'Sin cobrar'], filas: cobranza.map((m) => [mesDe(m.mes).titulo, formatImporte(m.cobrada), formatImporte(m.porVencer), formatImporte(m.sinCobrar)]) }}>
        <Columnas apiladas columnas={conMes(cobranza)} series={COBRANZA} formato={formatImporte} formatoEje={importeCorto} />
      </Grafico>

      <Grafico titulo="Cobranza por modalidad de pago" bajada="Porcentaje cobrado de las cuotas ya vencidas o pagadas" series={MODALIDADES}
        vacio={!modalidades.length && 'Sin cuotas vencidas ni pagadas.'}
        tabla={{ columnas: ['Modalidad', 'Cobradas', 'Sin cobrar'], filas: modalidades.map((m) => [m.modalidad ? etiqueta(m.modalidad) : 'Sin definir', m.cobradas, m.sinCobrar]) }}>
        <BarrasPartes series={MODALIDADES} filas={modalidades.map((m) => ({ id: m.modalidad ?? '', nombre: m.modalidad ? etiqueta(m.modalidad) : 'Sin definir', valores: { cobradas: m.cobradas, sinCobrar: m.sinCobrar } }))} />
      </Grafico>

      <Grafico titulo={volumen.porProductor ? 'Volumen por productor y compañía' : 'Volumen por tipo de bien y compañía'} bajada="Cuota mensual de las pólizas activas"
        vacio={!volumen.filas.length && 'Sin pólizas activas.'}>
        <Matriz titulo="Volumen mensual por compañía" columnas={volumen.companias} filas={volumen.filas.map((f) => ({ ...f, nombre: grupo(f.nombre) }))} />
      </Grafico>

      <Grafico titulo="Cuota y suma asegurada" bajada="Cada punto es una póliza activa. Tocalo para abrirla." series={POLIZAS}
        vacio={!polizas.length && 'Sin pólizas activas con suma asegurada.'}
        tabla={{ columnas: ['Póliza', 'Suma asegurada', 'Cuota', 'Siniestros'], filas: polizas.map((p) => [p.numeroPoliza, formatImporte(p.sumaAsegurada), formatImporte(p.cuota), p.siniestros]) }}>
        <Dispersion ejeX="Suma asegurada del bien" ejeY="Cuota mensual" puntos={polizas.map((p) => ({
          id: p.id, to: `/polizas/${p.id}`, x: p.sumaAsegurada, y: p.cuota, tono: p.siniestros ? 'senal' : 'ink',
          detalle: { titulo: `${nombreBien(p.bien)}, de ${p.asegurado}`, datos: [
            { nombre: 'de cuota', valor: formatImporte(p.cuota) },
            { nombre: 'asegurados', valor: formatImporte(p.sumaAsegurada) },
            { nombre: p.siniestros === 1 ? 'siniestro' : 'siniestros', valor: String(p.siniestros) },
          ] },
        }))} />
      </Grafico>

      <Grafico titulo="Siniestros y reclamos por mes" bajada="Últimos 12 meses" series={TRAMITES}
        vacio={tramites.every((m) => !(m.siniestros + m.reclamos)) && 'Sin siniestros ni reclamos en el último año.'}
        tabla={{ columnas: ['Mes', 'Siniestros', 'Reclamos'], filas: tramites.map((m) => [mesDe(m.mes).titulo, m.siniestros, m.reclamos]) }}>
        <Columnas entero columnas={conMes(tramites)} series={TRAMITES} />
      </Grafico>

      <Grafico titulo="Pólizas y siniestros por compañía" bajada="Total registrado en cada una" series={COMPANIAS} vacio={!companias.length && 'Sin pólizas registradas.'}>
        <BarrasSeries series={COMPANIAS} filas={companias.map((c) => ({ id: c.id, nombre: c.nombre, to: `/polizas?compania=${c.id}`, valores: { polizas: c.polizas, siniestros: c.siniestros } }))} />
      </Grafico>

      <Grafico titulo="Zonas más dañadas" bajada="Siniestros de vehículos en los que se marcó cada zona" vacio={!zonas.length && 'Ningún siniestro tiene zonas marcadas.'}>
        <BarrasSeries series={ZONAS} filas={zonas.slice(0, 6).map((z) => ({ id: z.zona, nombre: nombreZona(z.zona), valores: { cantidad: z.cantidad } }))} />
      </Grafico>
    </div>
  );
}
