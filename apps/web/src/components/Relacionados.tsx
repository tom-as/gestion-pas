import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { EntidadDocumento, type EstadoPoliza, type EstadoSiniestro } from '@gestion-pas/types';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { cls, cn, estadoPolicaBadge, estadoSiniestroBadge } from '@/lib/cn';
import { abrirDocumento, TIPO_DOCUMENTO, type Documento } from '@/lib/documentos';
import { descripcionBien, etiqueta } from '@/lib/etiquetas';
import { formatDate, formatImporte } from '@/lib/format';

/* Referencias entre asegurados, bienes, pólizas y siniestros. */

interface Ref { id: string; nombre: string }
interface BienRef { id: string; tipo: string; marca?: string | null; modelo?: string | null; patente?: string | null }
export interface PolizaRelacionada {
  id: string; numeroPoliza: string; estado: EstadoPoliza; vigenciaInicio: string; vigenciaFin: string;
  importeCuotaVigente: number; bien: BienRef; compania: Ref;
}
interface SiniestroRelacionado {
  id: string; tipo: string; estado: EstadoSiniestro; fechaOcurrencia: string; bien: BienRef; compania: Ref;
}

/* ── Enlaces sobre un dato ──────────────────────────────── */

/** Fila de una tabla que abre su detalle, salvo que se toque un enlace de adentro */
export function FilaEnlace({ to, children }: { to: string; children: React.ReactNode }) {
  const navigate = useNavigate();
  return (
    <tr className={cls.trHover} onClick={(e) => { if (!(e.target as HTMLElement).closest('a, button')) navigate(to); }}>
      {children}
    </tr>
  );
}

/** Enlace discreto para las celdas de una tabla */
export function EnlaceCelda({ to, children }: { to: string; children: React.ReactNode }) {
  return <Link to={to} className="underline decoration-[var(--barra-vacia)] underline-offset-4 hover:decoration-current">{children}</Link>;
}

export function EnlaceBien({ bien }: { bien: BienRef }) {
  return <Link to={`/bienes/${bien.id}`} className="enlace">{descripcionBien(bien)}</Link>;
}

/** El organizador abre la cartera del productor; para el resto es solo un dato */
export function EnlaceProductor({ productor }: { productor?: Ref | null }) {
  const { isOrganizador } = useAuth();
  if (!productor) return <>—</>;
  return isOrganizador ? <Link to={`/asegurados?productor=${productor.id}`} className="enlace">{productor.nombre}</Link> : <>{productor.nombre}</>;
}

/** Abre las pólizas de esa compañía que el usuario puede ver */
export function EnlaceCompania({ compania }: { compania?: Ref | null }) {
  if (!compania) return <>—</>;
  return <Link to={`/polizas?compania=${compania.id}`} className="enlace">{compania.nombre}</Link>;
}

/* ── Consultas ──────────────────────────────────────────── */

const usePolizas = () => useQuery<PolizaRelacionada[]>({ queryKey: ['polizas'], queryFn: () => api.get('/polizas').then((r) => r.data) });

/**
 * Pólizas que cubrían el bien el día del siniestro, en la compañía donde se denunció.
 * El siniestro se registra sobre el bien, no sobre la póliza.
 */
export function PolizaDelSiniestro({ siniestro }: { siniestro: { bien: { id: string }; compania: { id: string }; fechaOcurrencia: string } }) {
  const { data, isLoading } = usePolizas();
  if (isLoading) return <>Cargando…</>;
  const fecha = siniestro.fechaOcurrencia.slice(0, 10);
  const cubren = (data ?? []).filter((p) => p.bien.id === siniestro.bien.id && p.compania.id === siniestro.compania.id
    && p.vigenciaInicio.slice(0, 10) <= fecha && fecha <= p.vigenciaFin.slice(0, 10));
  if (cubren.length === 0) return <span className="text-alerta">Ninguna vigente en esa fecha</span>;
  return <>{cubren.map((p) => <Link key={p.id} to={`/polizas/${p.id}`} className="enlace block">{p.numeroPoliza}</Link>)}</>;
}

/* ── Listas ─────────────────────────────────────────────── */

function Seccion({ titulo, vacio, cargando, error, cantidad, children }: {
  titulo: string; vacio: string; cargando: boolean; error?: boolean; cantidad: number; children: React.ReactNode;
}) {
  let aviso = '';
  if (cargando) aviso = 'Cargando…';
  else if (error) aviso = 'No se pudo cargar esta información.';
  else if (cantidad === 0) aviso = vacio;
  return (
    <section className="min-w-0 flex-[1_1_320px]">
      <h2 className="subtitulo mb-3">{titulo}</h2>
      {aviso ? <p className="border-t border-linea py-4 text-mut">{aviso}</p> : <ul>{children}</ul>}
    </section>
  );
}

const FILA = 'group flex items-baseline justify-between gap-4 py-4';

export function PolizasDelBien({ bienId }: { bienId: string }) {
  const { data, isLoading, isError } = usePolizas();
  const polizas = (data ?? []).filter((p) => p.bien.id === bienId);
  return (
    <Seccion titulo="Pólizas" vacio="Este bien no tiene pólizas." cargando={isLoading} error={isError} cantidad={polizas.length}>
      {polizas.map((p) => (
        <li key={p.id} className="border-t border-linea">
          <Link to={`/polizas/${p.id}`} className={FILA}>
            <span className="min-w-0"><strong className="block text-lg group-hover:underline [overflow-wrap:anywhere]">{p.numeroPoliza}</strong><span className="text-mut">{p.compania.nombre}, hasta el {formatDate(p.vigenciaFin)}</span></span>
            <span className="text-right"><strong className="block text-lg">{formatImporte(p.importeCuotaVigente)}</strong><span className={cn(cls.badge, estadoPolicaBadge[p.estado])}>{etiqueta(p.estado)}</span></span>
          </Link>
        </li>
      ))}
    </Seccion>
  );
}

/** Siniestros de un bien o, si se pasa la póliza, los ocurridos durante su vigencia en esa compañía */
export function SiniestrosDelBien({ bienId, poliza }: { bienId: string; poliza?: Pick<PolizaRelacionada, 'vigenciaInicio' | 'vigenciaFin' | 'compania'> }) {
  const { data, isLoading, isError } = useQuery<SiniestroRelacionado[]>({ queryKey: ['siniestros'], queryFn: () => api.get('/siniestros').then((r) => r.data) });
  const siniestros = (data ?? []).filter((s) => {
    const fecha = s.fechaOcurrencia.slice(0, 10);
    return s.bien.id === bienId && (!poliza
      || (s.compania.id === poliza.compania.id && poliza.vigenciaInicio.slice(0, 10) <= fecha && fecha <= poliza.vigenciaFin.slice(0, 10)));
  });
  return (
    <Seccion titulo="Siniestros" vacio={poliza ? 'Sin siniestros durante esta vigencia.' : 'Sin siniestros registrados.'} cargando={isLoading} error={isError} cantidad={siniestros.length}>
      {siniestros.map((s) => (
        <li key={s.id} className="border-t border-linea">
          <Link to={`/siniestros/${s.id}`} className={FILA}>
            <span className="min-w-0"><strong className="block text-lg group-hover:underline">{etiqueta(s.tipo)}</strong><span className="text-mut">{formatDate(s.fechaOcurrencia)}, {s.compania.nombre}</span></span>
            <span className={cn(cls.badge, estadoSiniestroBadge[s.estado])}>{etiqueta(s.estado)}</span>
          </Link>
        </li>
      ))}
    </Seccion>
  );
}

export function DocumentosDe({ entidad, id }: { entidad: EntidadDocumento; id: string }) {
  const { data = [], isLoading, isError } = useQuery<Documento[]>({
    queryKey: ['documentos', entidad, id],
    queryFn: () => api.get(`/documentos?entidad=${entidad}&entidadId=${id}`).then((r) => r.data),
  });
  return (
    <Seccion titulo="Documentos" vacio="Sin documentos cargados." cargando={isLoading} error={isError} cantidad={data.length}>
      {data.map((d) => (
        <li key={d.id} className="border-t border-linea">
          <button type="button" onClick={() => abrirDocumento(d.archivoUrl)} className={cn(FILA, 'w-full text-left')}>
            <span className="min-w-0"><strong className="block text-lg group-hover:underline">{TIPO_DOCUMENTO[d.tipo]}</strong><span className="text-mut">{[d.tramiteContexto, formatDate(d.fechaIncorporacion)].filter(Boolean).join(', ')}</span></span>
            <span className="enlace">Abrir</span>
          </button>
        </li>
      ))}
    </Seccion>
  );
}
