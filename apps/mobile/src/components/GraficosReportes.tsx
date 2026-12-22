import React from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';
import { etiqueta, nombreBien } from '../lib/etiquetas';
import { partesFecha } from '../lib/fechas';
import { formatImporte, importeCorto } from '../lib/format';
import { nombreZona } from '../lib/zonas';
import { BarrasPartes, BarrasSeries, Columnas, Dispersion, Grafico, Matriz, type Serie } from './Graficos';
import Texto from './Texto';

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

function columnaMes({ mes, ...valores }: any) {
  const { mes: rotulo, anio } = partesFecha(`${mes}-01`);
  return { id: mes, rotulo, titulo: `${rotulo.charAt(0).toUpperCase()}${rotulo.slice(1)} ${anio}`, valores };
}

export default function GraficosReportes({ navigation }: any) {
  const { data, isLoading } = useQuery<any>({
    queryKey: ['r-graficos'],
    queryFn: () => api.get('/reportes/graficos').then((r) => r.data),
  });
  if (!data) return <Texto variante="mut" style={{ marginBottom: 34 }}>{isLoading ? 'Cargando gráficos…' : 'No se pudieron cargar los gráficos.'}</Texto>;

  const { cobranza, modalidades, companias, volumen, tramites, zonas, polizas } = data;
  const hoy = new Date();
  const mesActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;

  return (
    <>
      <Grafico titulo="Cobranza por mes" bajada="Importe de las cuotas según el mes en que vencen" series={COBRANZA}
        vacio={cobranza.every((m: any) => !(m.cobrada + m.porVencer + m.sinCobrar)) && 'Sin cuotas en estos meses.'}>
        <Columnas apiladas inicial={mesActual} columnas={cobranza.map(columnaMes)} series={COBRANZA} formato={formatImporte} formatoEje={importeCorto} />
      </Grafico>

      <Grafico titulo="Cobranza por modalidad de pago" bajada="Porcentaje cobrado de las cuotas ya vencidas o pagadas" series={MODALIDADES} vacio={!modalidades.length && 'Sin cuotas vencidas ni pagadas.'}>
        <BarrasPartes series={MODALIDADES} filas={modalidades.map((m: any) => ({ id: m.modalidad ?? '', nombre: m.modalidad ? etiqueta(m.modalidad) : 'Sin definir', valores: m }))} />
      </Grafico>

      <Grafico titulo={volumen.porProductor ? 'Volumen por productor y compañía' : 'Volumen por tipo de bien y compañía'} bajada="Cuota mensual de las pólizas activas" vacio={!volumen.filas.length && 'Sin pólizas activas.'}>
        <Matriz columnas={volumen.companias} filas={volumen.filas.map((f: any) => ({ ...f, nombre: volumen.porProductor ? f.nombre : etiqueta(f.nombre) }))} />
      </Grafico>

      <Grafico titulo="Cuota y suma asegurada" bajada="Cada punto es una póliza activa" series={POLIZAS} vacio={!polizas.length && 'Sin pólizas activas con suma asegurada.'}>
        <Dispersion ejeX="Suma asegurada del bien" ejeY="Cuota mensual" puntos={polizas.map((p: any) => ({
          id: p.id, x: p.sumaAsegurada, y: p.cuota, tono: p.siniestros ? 'senal' : 'ink',
          titulo: `${nombreBien(p.bien)}, de ${p.asegurado}`,
          detalle: `${formatImporte(p.cuota)} de cuota, ${formatImporte(p.sumaAsegurada)} asegurados, ${p.siniestros} ${p.siniestros === 1 ? 'siniestro' : 'siniestros'}`,
          onPress: () => navigation.push('PolizaDetail', { polizaId: p.id }),
        }))} />
      </Grafico>

      <Grafico titulo="Siniestros y reclamos por mes" bajada="Últimos 12 meses" series={TRAMITES}
        vacio={tramites.every((m: any) => !(m.siniestros + m.reclamos)) && 'Sin siniestros ni reclamos en el último año.'}>
        <Columnas entero inicial={mesActual} columnas={tramites.map(columnaMes)} series={TRAMITES} />
      </Grafico>

      <Grafico titulo="Pólizas y siniestros por compañía" bajada="Total registrado en cada una" series={COMPANIAS} vacio={!companias.length && 'Sin pólizas registradas.'}>
        <BarrasSeries series={COMPANIAS} filas={companias.map((c: any) => ({ id: c.id, nombre: c.nombre, valores: c }))} />
      </Grafico>

      <Grafico titulo="Zonas más dañadas" bajada="Siniestros de vehículos en los que se marcó cada zona" vacio={!zonas.length && 'Ningún siniestro tiene zonas marcadas.'}>
        <BarrasSeries series={ZONAS} filas={zonas.slice(0, 6).map((z: any) => ({ id: z.zona, nombre: nombreZona(z.zona), valores: z }))} />
      </Grafico>
    </>
  );
}
