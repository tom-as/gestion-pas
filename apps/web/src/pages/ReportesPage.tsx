import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { formatDate, formatImporte } from '@/lib/format';
import { EstadoPoliza, EstadoSiniestro, EstadoReclamo } from '@gestion-pas/types';
import { Encabezado } from '@/components/Pagina';
import GraficosReportes from '@/components/GraficosReportes';
import { EnlaceCelda } from '@/components/Relacionados';
import { IconChevronRight } from '@/components/ui/icons';
import { cn, cls, estadoPolicaBadge } from '@/lib/cn';
import { etiqueta } from '@/lib/etiquetas';

/* ── Tipos de respuesta ──────────────────────────────────── */
interface CarteraResp    { total: number; asegurados: { id: string; nombre: string; dniCuil: string; productor: { id: string; nombre: string } | null }[] }
interface VencimientosResp { total: number; cuotas: { id: string; numeroCuota: number; importe: number; fechaVencimiento: string; poliza: { id: string; numeroPoliza: string; asegurado?: string; compania?: string } }[] }
interface EstadosResp    { total: number; porEstado: Record<string, number> }
interface PolizasResp    { total: number; porEstado: Record<string, number>; polizas: { id: string; numeroPoliza: string; estado: EstadoPoliza; vigenciaFin: string; asegurado: { id: string; nombre: string }; compania: { nombre: string } }[] }
interface ComisionesResp { total: number; productores: { id: string; nombre: string; estado: string; polizasActivas: number; totalImporteCuotasMes: number }[] }
interface IncompletosResp{ total: number; bienes: { id: string; tipo: string; asegurado: { id: string; nombre: string } | null; camposFaltantes: string[] }[] }

/* ── Indicador ───────────────────────────────────────────── */
function Indicador({ rotulo, valor, alerta }: { rotulo: string; valor?: number; alerta?: boolean }) {
  return (
    <div className={cn('border-t-[3px] pt-2', alerta && valor ? 'border-alerta' : 'border-ink')}>
      <dt className="text-mut">{rotulo}</dt>
      <dd className={cn('text-[44px] font-black leading-none tracking-[-.03em]', alerta && valor ? 'text-alerta' : undefined)}>{valor ?? '—'}</dd>
    </div>
  );
}

/* ── Barras horizontales: el dato va escrito, la barra compara ── */
interface Barra { id: string; nombre: string; valor: number; texto: string; nota?: string; alerta?: boolean }

function Barras({ titulo, items, cargando, vacio }: { titulo: string; items: Barra[]; cargando: boolean; vacio: string }) {
  const mayor = Math.max(1, ...items.map((i) => i.valor));
  return (
    <section>
      <h2 className="subtitulo mb-3">{titulo}</h2>
      {cargando && <Cargando />}
      {!cargando && items.length === 0 && <p className="border-t border-linea py-4 text-mut">{vacio}</p>}
      <ul>
        {items.map((i) => (
          <li key={i.id} className="border-t border-linea py-3.5">
            <p className="flex items-baseline justify-between gap-4">
              <span>{i.nombre}{i.nota && <span className="text-mut">, {i.nota}</span>}</span>
              <strong className={i.alerta ? 'text-alerta' : undefined}>{i.texto}</strong>
            </p>
            <div aria-hidden="true" className="mt-2 h-2.5 bg-suave">
              <div className={cn('h-full', i.alerta ? 'bg-senal' : 'bg-ink')} style={{ width: `${(i.valor / mayor) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function porEstado(datos: Record<string, number> | undefined, orden: string[], alertas: string[]): Barra[] {
  return orden.filter((e) => datos?.[e] !== undefined).map((e) => ({
    id: e, nombre: etiqueta(e), valor: datos![e], texto: String(datos![e]), alerta: alertas.includes(e),
  }));
}

/* ── Tabla de detalle que se abre y se cierra ────────────── */
function Section({ title, badge, defaultOpen = false, children }: {
  title: string; badge?: string | number; defaultOpen?: boolean; children: React.ReactNode;
}) {
  return (
    <details open={defaultOpen} className="surface group mb-3">
      <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 sm:px-7 [&::-webkit-details-marker]:hidden">
        <h2 className="subtitulo">{title}{badge !== undefined && <span className="font-medium text-mut"> {badge}</span>}</h2>
        <IconChevronRight size={20} className="shrink-0 transition-transform group-open:rotate-90" />
      </summary>
      {children}
    </details>
  );
}

function Cargando() {
  return <p className="px-5 pb-6 text-mut sm:px-7">Cargando…</p>;
}

/* ── Página ──────────────────────────────────────────────── */
export default function ReportesPage() {
  const cartera    = useQuery<CarteraResp>({
    queryKey: ['r', 'cartera'],
    queryFn: () => api.get('/reportes/cartera-asegurados').then((r) => r.data),
  });
  const venc30     = useQuery<VencimientosResp>({
    queryKey: ['r', 'venc', 30],
    queryFn: () => api.get('/reportes/vencimientos-proximos?dias=30').then((r) => r.data),
  });
  const siniestros = useQuery<EstadosResp>({
    queryKey: ['r', 'siniestros'],
    queryFn: () => api.get('/reportes/siniestros').then((r) => r.data),
  });
  const reclamos   = useQuery<EstadosResp>({
    queryKey: ['r', 'reclamos'],
    queryFn: () => api.get('/reportes/reclamos').then((r) => r.data),
  });
  const polizas    = useQuery<PolizasResp>({
    queryKey: ['r', 'polizas'],
    queryFn: () => api.get('/reportes/polizas').then((r) => r.data),
  });
  const comisiones = useQuery<ComisionesResp>({
    queryKey: ['r', 'comisiones'],
    queryFn: () => api.get('/reportes/comisiones').then((r) => r.data),
  });
  const incompletos= useQuery<IncompletosResp>({
    queryKey: ['r', 'incompletos'],
    queryFn: () => api.get('/reportes/datos-incompletos').then((r) => r.data),
  });

  const volumen: Barra[] = [...(comisiones.data?.productores ?? [])]
    .sort((a, b) => b.totalImporteCuotasMes - a.totalImporteCuotasMes)
    .map((p) => ({ id: p.id, nombre: p.nombre, valor: p.totalImporteCuotasMes, texto: formatImporte(p.totalImporteCuotasMes), nota: `${p.polizasActivas} ${p.polizasActivas === 1 ? 'póliza' : 'pólizas'}` }));

  return (
    <div>
      <Encabezado titulo="Reportes" />

      <dl className="mb-11 grid grid-cols-2 gap-x-6 gap-y-7 md:grid-cols-3 xl:grid-cols-6">
        <Indicador rotulo="Asegurados" valor={cartera.data?.total} />
        <Indicador rotulo="Pólizas activas" valor={polizas.data && (polizas.data.porEstado[EstadoPoliza.ACTIVA] ?? 0)} />
        <Indicador rotulo="Vencen en 30 días" valor={venc30.data?.total} />
        <Indicador rotulo="Siniestros abiertos" valor={siniestros.data && (siniestros.data.porEstado[EstadoSiniestro.ABIERTO] ?? 0)} alerta />
        <Indicador rotulo="Reclamos abiertos" valor={reclamos.data && (reclamos.data.porEstado[EstadoReclamo.ABIERTO] ?? 0)} alerta />
        <Indicador rotulo="Bienes incompletos" valor={incompletos.data?.total} alerta />
      </dl>

      <div className="banda mb-9">
        <GraficosReportes />
        <div className="mt-14 grid gap-x-16 gap-y-10 md:grid-cols-2">
        <Barras titulo="Siniestros por estado" cargando={siniestros.isLoading} vacio="Sin siniestros registrados."
          items={porEstado(siniestros.data?.porEstado, Object.values(EstadoSiniestro), [EstadoSiniestro.ABIERTO])} />
        <Barras titulo="Reclamos por estado" cargando={reclamos.isLoading} vacio="Sin reclamos registrados."
          items={porEstado(reclamos.data?.porEstado, Object.values(EstadoReclamo), [EstadoReclamo.ABIERTO])} />
        <Barras titulo="Pólizas por estado" cargando={polizas.isLoading} vacio="Sin pólizas registradas."
          items={porEstado(polizas.data?.porEstado, Object.values(EstadoPoliza), [EstadoPoliza.SUSPENDIDA])} />
        <Barras titulo="Volumen mensual por productor" cargando={comisiones.isLoading} vacio="Sin pólizas activas." items={volumen} />
      </div>
      </div>

      <Section title="Cartera de asegurados" badge={cartera.data?.total} defaultOpen>
        {cartera.isLoading ? <Cargando /> : (
          <table className={cls.table}>
            <thead><tr>
              <th>Nombre</th>
              <th>DNI / CUIL</th>
              <th>Productor</th>
            </tr></thead>
            <tbody>
              {cartera.data?.asegurados.map((a) => (
                <tr key={a.id}>
                  <td><EnlaceCelda to={`/asegurados/${a.id}`}>{a.nombre}</EnlaceCelda></td>
                  <td>{a.dniCuil}</td>
                  <td>{a.productor?.nombre ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="Vencimientos próximos (30 días)" badge={venc30.data?.total}>
        {venc30.isLoading ? <Cargando /> :
         venc30.data?.total === 0
           ? <p className="px-5 pb-6 text-mut sm:px-7">Sin cuotas que venzan en los próximos 30 días.</p>
           : (
           <table className={cls.table}>
             <thead><tr>
               <th>Póliza</th>
               <th>Asegurado</th>
               <th>Compañía</th>
               <th>Vencimiento</th>
               <th className="md:text-right">Importe</th>
             </tr></thead>
             <tbody>
               {venc30.data?.cuotas.map((c) => (
                 <tr key={c.id}>
                   <td><EnlaceCelda to={`/polizas/${c.poliza.id}`}>{c.poliza.numeroPoliza}</EnlaceCelda></td>
                   <td>{c.poliza.asegurado ?? '—'}</td>
                   <td>{c.poliza.compania ?? '—'}</td>
                   <td>{formatDate(c.fechaVencimiento)}</td>
                   <td className="md:text-right font-bold">{formatImporte(c.importe)}</td>
                 </tr>
               ))}
             </tbody>
           </table>
         )}
      </Section>

      <Section title="Detalle de pólizas" badge={polizas.data?.total}>
        {polizas.isLoading ? <Cargando /> : (
          <table className={cls.table}>
            <thead><tr>
              <th>Número</th>
              <th>Asegurado</th>
              <th>Compañía</th>
              <th>Vence</th>
              <th>Estado</th>
            </tr></thead>
            <tbody>
              {polizas.data?.polizas.map((p) => (
                <tr key={p.id}>
                  <td><EnlaceCelda to={`/polizas/${p.id}`}>{p.numeroPoliza}</EnlaceCelda></td>
                  <td><EnlaceCelda to={`/asegurados/${p.asegurado.id}`}>{p.asegurado.nombre}</EnlaceCelda></td>
                  <td>{p.compania.nombre}</td>
                  <td>{formatDate(p.vigenciaFin)}</td>
                  <td>
                    <span className={cn(cls.badge, estadoPolicaBadge[p.estado])}>{etiqueta(p.estado)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="Volumen mensual por productor" badge={comisiones.data?.productores.length}>
        {comisiones.isLoading ? <Cargando /> :
         !comisiones.data?.productores.length
           ? <p className="px-5 pb-6 text-mut sm:px-7">Sin datos.</p>
           : (
           <table className={cls.table}>
             <thead><tr>
               <th>Productor</th>
               <th>Estado</th>
               <th>Pólizas activas</th>
               <th className="md:text-right">Total cuotas / mes</th>
             </tr></thead>
             <tbody>
               {comisiones.data.productores.map((p) => (
                 <tr key={p.id}>
                   <td>{p.nombre}</td>
                   <td>
                     {etiqueta(p.estado)}
                   </td>
                   <td>{p.polizasActivas}</td>
                   <td className="md:text-right font-bold">
                     {formatImporte(p.totalImporteCuotasMes)}
                   </td>
                 </tr>
               ))}
             </tbody>
           </table>
         )}
      </Section>

      <Section
        title="Bienes con datos incompletos"
        badge={incompletos.data?.total}
      >
        {incompletos.isLoading ? <Cargando /> :
         incompletos.data?.total === 0 ? (
           <p className="px-5 pb-6 text-mut sm:px-7">Todos los bienes tienen datos completos.</p>
         ) : (
           <table className={cls.table}>
             <thead><tr>
               <th>Tipo</th>
               <th>Asegurado</th>
               <th>Campos faltantes</th>
             </tr></thead>
             <tbody>
               {incompletos.data?.bienes.map((b) => (
                 <tr key={b.id}>
                   <td>
                     <EnlaceCelda to={`/bienes/${b.id}`}>{etiqueta(b.tipo)}</EnlaceCelda>
                   </td>
                   <td>{b.asegurado ? <EnlaceCelda to={`/asegurados/${b.asegurado.id}`}>{b.asegurado.nombre}</EnlaceCelda> : '—'}</td>
                   <td>
                     <span className="font-bold text-alerta">{b.camposFaltantes.map((c) => etiqueta(c).toLowerCase()).join(', ')}</span>
                   </td>
                 </tr>
               ))}
             </tbody>
           </table>
         )}
      </Section>
    </div>
  );
}
