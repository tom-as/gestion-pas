import { useNavigate } from 'react-router-dom';
import { EstadoPoliza, EstadoReclamo, EstadoSiniestro } from '@gestion-pas/types';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import api from '@/lib/api';
import { formatDate, formatMoney } from '@/lib/format';
import { cn, cls } from '@/lib/cn';
import OperationalAlert from '@/components/ui/OperationalAlert';
import RecordCode from '@/components/ui/RecordCode';
import { useAuth } from '@/context/AuthContext';
import { useDarkMode } from '@/lib/useDarkMode';
import {
  IconSiniestro, IconPoliza, IconVencimiento, IconReclamo,
  IconAsegurado, IconTrendUp, IconArrowRight,
} from '@/components/ui/icons';

/* ── API response types ─────────────────────────────────── */
interface CarteraResponse { total: number }
interface VencimientosResponse {
  total: number;
  cuotas: {
    id: string; numeroCuota: number; importe: number; fechaVencimiento: string;
    poliza: { id: string; numeroPoliza: string; asegurado?: string | null; compania?: string | null }
  }[];
}
interface SiniestrosResponse {
  total: number; porEstado: Record<string, number>;
  siniestros: { id: string; tipo: string; estado: string; fechaOcurrencia: string; asegurado?: { nombre: string } | null }[];
}
interface PolizasResponse {
  total: number; porEstado: Record<string, number>;
  polizas: { id: string; numeroPoliza: string; vigenciaInicio: string; vigenciaFin: string; asegurado?: { id: string; nombre: string } | null }[];
}
interface ReclamosResponse {
  reclamos: { id: string; tipo: string; estado: string; fechaApertura: string; asegurado?: { nombre: string } | null }[];
}

/* ── Helpers ─────────────────────────────────────────────── */
function diffDays(fechaStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(fechaStr + 'T00:00:00');
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

/** Último día de cada uno de los últimos `n` meses (el actual incluido), como 'YYYY-MM-DD' */
function finesDeMes(n: number): string[] {
  const hoy = new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - (n - 1 - i) + 1, 0);
    return d.toLocaleDateString('sv-SE');
  });
}

/** Convierte una serie de valores en el trazado SVG (200×52) que dibuja AreaChart */
function sparkPath(values: number[]): string {
  if (values.length < 2) return 'M0,26 L200,26';
  const max = Math.max(...values);
  const min = Math.min(...values);
  const step = 200 / (values.length - 1);
  return values
    .map((v, i) => {
      const y = max === min ? 26 : 46 - ((v - min) / (max - min)) * 40;
      return `${i === 0 ? 'M' : 'L'}${Math.round(i * step)},${Math.round(y)}`;
    })
    .join(' ');
}

/** Series reales para los gráficos de las tarjetas de Inicio */
function kpiSeries(polizas?: PolizasResponse, siniestros?: SiniestrosResponse, vencimientos?: VencimientosResponse) {
  const meses = finesDeMes(9);
  const lista = polizas?.polizas ?? [];
  // Pólizas en vigor y asegurados con cobertura al cierre de cada mes
  const enVigor = meses.map((fin) => lista.filter((p) => p.vigenciaInicio <= fin && p.vigenciaFin >= fin));
  const polizasSerie = enVigor.map((ps) => ps.length);
  const aseguradosSerie = enVigor.map((ps) => new Set(ps.map((p) => p.asegurado?.id)).size);
  // Siniestros ocurridos en cada mes
  const siniestrosSerie = meses.map((fin) => {
    const mes = fin.slice(0, 7);
    return (siniestros?.siniestros ?? []).filter((x) => x.fechaOcurrencia.slice(0, 7) === mes).length;
  });
  // Cuotas que vencen cada día de la próxima semana
  const vencimientosSerie = Array.from({ length: 8 }, (_, d) =>
    (vencimientos?.cuotas ?? []).filter((c) => diffDays(c.fechaVencimiento) === d).length);

  const hoy = new Date().toLocaleDateString('sv-SE');
  const conCobertura = new Set(lista.filter((p) => p.vigenciaInicio <= hoy && p.vigenciaFin >= hoy).map((p) => p.asegurado?.id)).size;
  const activas = polizas?.porEstado[EstadoPoliza.ACTIVA] ?? 0;
  const pctEnVigor = polizas?.total ? Math.round((activas / polizas.total) * 100) : 0;

  return {
    asegurados: sparkPath(aseguradosSerie),
    polizas: sparkPath(polizasSerie),
    siniestros: sparkPath(siniestrosSerie),
    vencimientos: sparkPath(vencimientosSerie),
    conCobertura,
    pctEnVigor,
  };
}

/* ── Actividad reciente (siniestros, reclamos y pólizas, más nuevos primero) ── */
type ActividadTipo = 'siniestro' | 'reclamo' | 'poliza';
interface ActividadItem { tipo: ActividadTipo; titulo: string; detalle: string; fecha: string; href: string }

/** Valores de enum que necesitan tilde al mostrarse */
const ETIQUETA_ACENTOS: Record<string, string> = {
  colision: 'Colisión',
  en_gestion: 'En gestión',
  facturacion: 'Facturación',
};

function etiqueta(valor: string): string {
  if (ETIQUETA_ACENTOS[valor]) return ETIQUETA_ACENTOS[valor];
  const t = valor.replace(/_/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function useActividadReciente(limite: number): { items: ActividadItem[]; isLoading: boolean } {
  const siniestros = useQuery<SiniestrosResponse>({
    queryKey: ['reportes', 'siniestros'],
    queryFn: () => api.get('/reportes/siniestros').then((r) => r.data),
  });
  const reclamos = useQuery<ReclamosResponse>({
    queryKey: ['reportes', 'reclamos'],
    queryFn: () => api.get('/reportes/reclamos').then((r) => r.data),
  });
  const polizas = useQuery<PolizasResponse>({
    queryKey: ['reportes', 'polizas'],
    queryFn: () => api.get('/reportes/polizas').then((r) => r.data),
  });

  const hoy = new Date().toLocaleDateString('sv-SE');
  const items: ActividadItem[] = [
    ...(siniestros.data?.siniestros ?? []).map((x) => ({
      tipo: 'siniestro' as const,
      titulo: `Siniestro: ${etiqueta(x.tipo)}`,
      detalle: `${x.asegurado?.nombre ?? '—'} · ${etiqueta(x.estado)}`,
      fecha: x.fechaOcurrencia.slice(0, 10),
      href: `/siniestros/${x.id}`,
    })),
    ...(reclamos.data?.reclamos ?? []).map((r) => ({
      tipo: 'reclamo' as const,
      titulo: `Reclamo: ${etiqueta(r.tipo)}`,
      detalle: `${r.asegurado?.nombre ?? '—'} · ${etiqueta(r.estado)}`,
      fecha: r.fechaApertura.slice(0, 10),
      href: `/reclamos/${r.id}`,
    })),
    ...(polizas.data?.polizas ?? []).map((p) => ({
      tipo: 'poliza' as const,
      titulo: `Inicio de vigencia ${p.numeroPoliza}`,
      detalle: p.asegurado?.nombre ?? '—',
      fecha: p.vigenciaInicio.slice(0, 10),
      href: `/polizas/${p.id}`,
    })),
  ]
    .filter((i) => i.fecha <= hoy)
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .slice(0, limite);

  return { items, isLoading: siniestros.isLoading || reclamos.isLoading || polizas.isLoading };
}

/** "Hoy", "Ayer", "Hace N días" o la fecha completa */
function haceCuanto(fecha: string): string {
  const d = -diffDays(fecha);
  if (d <= 0) return 'Hoy';
  if (d === 1) return 'Ayer';
  if (d < 30) return `Hace ${d} días`;
  return formatDate(fecha);
}

/* ── Skeleton inline ─────────────────────────────────────── */
function Sk({ w, h = 20 }: { w: number | string; h?: number }) {
  return (
    <span
      className="skeleton inline-block"
      style={{ width: w, height: h, borderRadius: 0, verticalAlign: 'middle' }}
    />
  );
}

/* ════════════════════════════════════════════════════════════
   SWISS / STITCH NEW UI — only rendered in light mode
   Dark mode uses the original dark-navy dashboard (below)
════════════════════════════════════════════════════════════ */

/* ── Swiss KPI card ──────────────────────────────────────── */
interface SwissKpiProps {
  idx: string;       // "#01"
  label: string;
  value: number | string;
  sub: string;
  highlight?: boolean;  // red / accent label
  loading?: boolean;
}
function SwissKpi({ idx, label, value, sub, highlight = false, loading }: SwissKpiProps) {
  return (
    <div style={{
      padding: '20px 22px',
      borderRight: '1px solid var(--sw-border)',
      display: 'flex', flexDirection: 'column', gap: 6,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{
          fontSize: 10, fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase',
          color: highlight ? 'var(--sw-accent-red)' : 'var(--sw-text-muted)',
        }}>
          {label}
        </span>
        <span style={{ fontSize: 10, color: 'var(--sw-text-faint)', fontVariantNumeric: 'tabular-nums' }}>
          {idx}
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        {loading
          ? <Sk w={40} h={30} />
          : <span style={{
              fontSize: 36, fontWeight: 800, lineHeight: 1,
              letterSpacing: '-0.03em',
              color: highlight ? 'var(--sw-accent-red)' : 'var(--sw-text-primary)',
            }}>{value}</span>
        }
        {!loading && (
          <span style={{
            fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em',
            color: highlight ? 'var(--sw-accent-red)' : 'var(--sw-text-muted)',
          }}>{sub}</span>
        )}
      </div>
    </div>
  );
}

/* ── Swiss Vencimientos section ──────────────────────────── */
function SwissVencimientos() {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery<VencimientosResponse>({
    queryKey: ['reportes', 'vencimientos', 7],
    queryFn: () => api.get('/reportes/vencimientos-proximos?dias=7').then((r) => r.data),
  });

  return (
    <div style={{
      border: '1px solid var(--sw-border)',
      borderLeft: '3px solid var(--sw-accent-red)',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '14px 18px', borderBottom: '1px solid var(--sw-border)',
        background: 'var(--sw-surface)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 8, height: 8, background: 'var(--sw-accent-red)', borderRadius: 0, display: 'inline-block' }} aria-hidden="true" />
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--sw-text-primary)' }}>
            Vencimientos próximos
          </span>
          <span style={{
            fontSize: 10, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase',
            padding: '2px 7px', border: '1px solid var(--sw-accent-red)',
            color: 'var(--sw-accent-red)', background: 'transparent',
          }}>
            Plazo 7 días
          </span>
        </div>
        <button
          onClick={() => navigate('/polizas')}
          style={{
            display: 'flex', alignItems: 'center', gap: 5,
            fontSize: 11, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase',
            color: 'var(--sw-text-muted)', background: 'none', border: 'none', cursor: 'pointer',
          }}
          aria-label="Ver todas las pólizas"
        >
          Ver todo <IconArrowRight size={12} />
        </button>
      </div>

      {/* Rows */}
      {isLoading && (
        <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[1, 2].map(i => <Sk key={i} w="100%" h={52} />)}
        </div>
      )}
      {!isLoading && (!data || data.total === 0) && (
        <p style={{ padding: '20px 18px', fontSize: 13, color: 'var(--sw-text-faint)', textAlign: 'center' }}>
          Sin vencimientos en los próximos 7 días
        </p>
      )}
      {(data?.cuotas ?? []).map((c, i) => {
        const dias = diffDays(c.fechaVencimiento);
        const urgent = dias <= 3;
        const initials = (c.poliza.asegurado ?? '?').slice(0, 2).toUpperCase();
        return (
          <button
            key={c.id}
            onClick={() => navigate(`/polizas/${c.poliza.id}`)}
            className="w-full text-left"
            style={{
              display: 'flex', alignItems: 'center', gap: 14,
              padding: '14px 18px',
              borderTop: i > 0 ? '1px solid var(--sw-border)' : undefined,
              background: 'var(--sw-bg)', cursor: 'pointer', transition: 'background 0.1s',
            }}
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--sw-surface)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'var(--sw-bg)')}
            aria-label={`Ver póliza de ${c.poliza.asegurado} — vence en ${dias} días`}
          >
            {/* Avatar */}
            <div aria-hidden="true" style={{
              width: 36, height: 36, borderRadius: 0, flexShrink: 0,
              background: 'var(--sw-green-dark)', color: '#fff',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 12, fontWeight: 700,
            }}>
              {initials}
            </div>

            {/* Name + company */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--sw-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {c.poliza.asegurado ?? '—'}
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                <svg viewBox="0 0 12 12" width="10" height="10" fill="none" aria-hidden="true">
                  <rect x="1" y="2" width="10" height="8" rx="1" stroke="currentColor" strokeWidth="1.2" style={{ color: 'var(--sw-text-faint)' }} />
                  <path d="M1 5h10" stroke="currentColor" strokeWidth="1.2" style={{ color: 'var(--sw-text-faint)' }} />
                </svg>
                <span style={{ fontSize: 11, color: 'var(--sw-text-faint)' }}>
                  {c.poliza.compania ?? '—'} // {c.poliza.numeroPoliza}
                </span>
              </div>
            </div>

            {/* Vencimiento */}
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <p style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--sw-text-faint)', marginBottom: 2 }}>
                Vencimiento
              </p>
              <p style={{
                fontSize: 12, fontWeight: 700, fontVariantNumeric: 'tabular-nums',
                color: urgent ? 'var(--sw-accent-red)' : 'var(--sw-text-primary)',
              }}>
                {formatDate(c.fechaVencimiento)}
              </p>
            </div>

            {/* Importe */}
            <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 20 }}>
              <p style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--sw-text-faint)', marginBottom: 2 }}>
                Importe
              </p>
              <p style={{ fontSize: 13, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--sw-text-primary)' }}>
                {formatMoney(c.importe)}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

/* ── Swiss Activity Feed ─────────────────────────────────── */
const SWISS_ACTIVITY_STYLE: Record<ActividadTipo, { iconPath: string; dot: string }> = {
  siniestro: { iconPath: 'M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z', dot: '#e05050' },
  poliza:    { iconPath: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', dot: '#1a3a2a' },
  reclamo:   { iconPath: 'M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z', dot: '#6b7280' },
};

function SwissActivityFeed() {
  const navigate = useNavigate();
  const { items, isLoading } = useActividadReciente(4);
  const today = new Date().toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  return (
    <div style={{ border: '1px solid var(--sw-border)' }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '12px 16px', borderBottom: '1px solid var(--sw-border)',
        background: 'var(--sw-surface)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 8, height: 8, background: 'var(--sw-green-dark)', borderRadius: 0, display: 'inline-block' }} aria-hidden="true" />
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--sw-text-primary)' }}>
            Actividad reciente
          </span>
        </div>
        <span style={{ fontSize: 10, color: 'var(--sw-text-faint)', fontVariantNumeric: 'tabular-nums' }}>{today}</span>
      </div>
      <div>
        {isLoading && <div style={{ padding: '12px 16px' }}><Sk w="100%" h={36} /></div>}
        {!isLoading && items.length === 0 && (
          <p style={{ padding: '12px 16px', fontSize: 12, color: 'var(--sw-text-faint)' }}>Sin actividad registrada.</p>
        )}
        {items.map((item, i) => {
          const st = SWISS_ACTIVITY_STYLE[item.tipo];
          return (
          <button key={item.href} onClick={() => navigate(item.href)} style={{
            display: 'flex', alignItems: 'flex-start', gap: 10, width: '100%', textAlign: 'left',
            padding: '12px 16px', background: 'none', border: 'none', cursor: 'pointer',
            borderTop: i > 0 ? '1px solid var(--sw-border)' : undefined,
          }}>
            <div aria-hidden="true" style={{
              width: 28, height: 28, borderRadius: '50%', flexShrink: 0, marginTop: 1,
              background: st.dot + '18', border: `1px solid ${st.dot}30`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: st.dot,
            }}>
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={st.iconPath} />
              </svg>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--sw-text-primary)', lineHeight: 1.3 }}>{item.titulo}</p>
              <p style={{ fontSize: 11, color: 'var(--sw-text-faint)', marginTop: 2 }}>{haceCuanto(item.fecha)} · {item.detalle}</p>
            </div>
          </button>
          );
        })}
      </div>
      <div style={{ padding: '8px 16px', borderTop: '1px solid var(--sw-border)', background: 'var(--sw-surface)' }}>
        <button
          onClick={() => navigate('/siniestros')}
          style={{
            width: '100%', textAlign: 'center', fontSize: 11, fontWeight: 700,
            letterSpacing: '0.04em', textTransform: 'uppercase',
            color: 'var(--sw-text-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: '4px 0',
          }}
        >
          Ver todo
        </button>
      </div>
    </div>
  );
}

/* ── Swiss Quick Actions ─────────────────────────────────── */
function SwissQuickActions() {
  const navigate = useNavigate();
  const items = [
    { label: 'Nuevo\nasegurado', icon: <IconAsegurado size={16} />, to: '/asegurados' },
    { label: 'Nueva\npóliza',   icon: <IconPoliza    size={16} />, to: '/polizas'    },
    { label: 'Registrar\nsiniestro', icon: <IconSiniestro size={16} />, to: '/siniestros' },
  ];
  return (
    <div style={{ border: '1px solid var(--sw-border)' }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '12px 16px', borderBottom: '1px solid var(--sw-border)',
        background: 'var(--sw-surface)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.8" style={{ color: 'var(--sw-green-dark)' }} aria-hidden="true">
            <polygon points="14 2 2 7 7 9 9 14 14 2" />
          </svg>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--sw-text-primary)' }}>
            Acciones operativas
          </span>
        </div>
        <span style={{ fontSize: 10, color: 'var(--sw-text-faint)' }}>Terminal Inmediata</span>
      </div>
      <div style={{ display: 'flex', gap: 0 }}>
        {items.map((item, i) => (
          <button
            key={item.to}
            onClick={() => navigate(item.to)}
            style={{
              flex: 1,
              display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
              gap: 10, padding: '14px 16px',
              borderRight: i < items.length - 1 ? '1px solid var(--sw-border)' : undefined,
              background: 'var(--sw-bg)', cursor: 'pointer', transition: 'background 0.1s',
              textAlign: 'left',
            }}
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--sw-surface)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'var(--sw-bg)')}
            aria-label={item.label.replace('\n', ' ')}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 32, height: 32, borderRadius: 0, flexShrink: 0,
                background: 'var(--sw-surface)', border: '1px solid var(--sw-border)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--sw-text-muted)',
              }}>
                {item.icon}
              </div>
              <span style={{
                fontSize: 12, fontWeight: 600, color: 'var(--sw-text-primary)',
                whiteSpace: 'pre-line', lineHeight: 1.3,
              }}>
                {item.label}
              </span>
            </div>
            <span style={{ color: 'var(--sw-text-faint)', flexShrink: 0, display: 'flex' }}><IconArrowRight size={12} /></span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── Swiss Dashboard — Org / Productor (LIGHT ONLY) ─────── */
function SwissDashboard() {
  const { user } = useAuth();
  const primerNombre = user?.nombre?.split(' ')[0] ?? '';
  const navigate = useNavigate();

  const cartera = useQuery<CarteraResponse>({
    queryKey: ['reportes', 'cartera'],
    queryFn: () => api.get('/reportes/cartera-asegurados').then((r) => r.data),
  });
  const siniestros = useQuery<SiniestrosResponse>({
    queryKey: ['reportes', 'siniestros'],
    queryFn: () => api.get('/reportes/siniestros').then((r) => r.data),
  });
  const polizas = useQuery<PolizasResponse>({
    queryKey: ['reportes', 'polizas'],
    queryFn: () => api.get('/reportes/polizas').then((r) => r.data),
  });
  const vencimientos = useQuery<VencimientosResponse>({
    queryKey: ['reportes', 'vencimientos', 7],
    queryFn: () => api.get('/reportes/vencimientos-proximos?dias=7').then((r) => r.data),
  });

  const isLoadingStats = cartera.isLoading || siniestros.isLoading;
  const siniestrosAbiertos  = siniestros.data?.porEstado[EstadoSiniestro.ABIERTO]    ?? 0;
  const siniestrosEnGestion = siniestros.data?.porEstado[EstadoSiniestro.EN_GESTION] ?? 0;
  const polizasActivas      = polizas.data?.porEstado[EstadoPoliza.ACTIVA]           ?? 0;
  const vencimientosCriticos = vencimientos.data?.total                              ?? 0;

  const today = new Date().toLocaleDateString('es-AR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).toUpperCase();

  const userId = user?.id?.toString().padStart(3, '0') ?? '---';
  const userRole = (user as any)?.perfil?.toUpperCase().replace('_', ' ') ?? '';

  return (
    <div className="space-y-6" style={{ fontFamily: 'var(--font-sans)' }}>

      {/* ── Hero banner ────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        style={{
          border: '1px solid var(--sw-border)',
          padding: '22px 28px',
          background: 'var(--sw-bg)',
          position: 'relative',
        }}
      >
        {/* Date + status badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 8, height: 8, background: 'var(--sw-green-dark)', display: 'inline-block' }} aria-hidden="true" />
            <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.07em', color: 'var(--sw-text-faint)' }}>
              {today}
            </span>
          </div>
          {!isLoadingStats && vencimientosCriticos === 0 && siniestrosAbiertos === 0 && (
            <span style={{
              fontSize: 10, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase',
              padding: '2px 9px', border: '1px solid var(--sw-border)',
              color: 'var(--sw-text-muted)', background: 'var(--sw-surface)',
            }}>
              Estado óptimo
            </span>
          )}
          {!isLoadingStats && (vencimientosCriticos > 0 || siniestrosAbiertos > 0) && (
            <span style={{
              fontSize: 10, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase',
              padding: '2px 9px', border: '1px solid var(--sw-accent-red)',
              color: 'var(--sw-accent-red)', background: 'transparent',
            }}>
              Atención requerida
            </span>
          )}
        </div>

        {/* Title */}
        <h1 style={{
          fontSize: 32, fontWeight: 800, color: 'var(--sw-text-primary)',
          lineHeight: 1.1, letterSpacing: '-0.03em', marginBottom: 8,
        }}>
          Bienvenido a su terminal
        </h1>

        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
          <p style={{ fontSize: 13, color: 'var(--sw-text-muted)', lineHeight: 1.6, maxWidth: 520 }}>
            {!isLoadingStats && (vencimientosCriticos > 0 || siniestrosAbiertos > 0)
              ? `Su cartera presenta ${vencimientosCriticos > 0 ? `${vencimientosCriticos} vencimiento${vencimientosCriticos !== 1 ? 's' : ''} esta semana` : ''}${vencimientosCriticos > 0 && siniestrosAbiertos > 0 ? ' y ' : ''}${siniestrosAbiertos > 0 ? `${siniestrosAbiertos} siniestro${siniestrosAbiertos !== 1 ? 's' : ''} abierto${siniestrosAbiertos !== 1 ? 's' : ''}` : ''}. Revise las gestiones pendientes.`
              : 'Su cartera consolidada presenta actividad relevante. Revise los vencimientos de ciclo y las gestiones pendientes de hoy.'
            }
          </p>
          <div style={{
            borderLeft: '2px solid var(--sw-border)',
            paddingLeft: 16, flexShrink: 0,
          }}>
            <p style={{ fontSize: 10, fontWeight: 600, color: 'var(--sw-text-faint)', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 2 }}>
              PAS ID
            </p>
            <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--sw-text-primary)', fontVariantNumeric: 'tabular-nums' }}>
              {userId.padStart(3, '0')}-{primerNombre.slice(0, 4).toUpperCase() || 'USER'}-{new Date().getFullYear().toString().slice(2)}
            </p>
          </div>
        </div>

        {/* KPI strip */}
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)',
          marginTop: 24, borderTop: '1px solid var(--sw-border)',
          marginLeft: -28, marginRight: -28,
        }}>
          <SwissKpi
            idx="#01"
            label="Asegurados"
            value={cartera.data?.total ?? 0}
            sub="activos"
            loading={cartera.isLoading}
          />
          <SwissKpi
            idx="#02"
            label="Siniestros"
            value={siniestrosAbiertos}
            sub={siniestrosAbiertos > 0 ? 'bajo peritaje' : 'sin abiertos'}
            highlight={siniestrosAbiertos > 0}
            loading={siniestros.isLoading}
          />
          <SwissKpi
            idx="#03"
            label="En trámite"
            value={siniestrosEnGestion}
            sub="liquidación"
            loading={siniestros.isLoading}
          />
          <SwissKpi
            idx="#04"
            label="Pólizas"
            value={polizasActivas}
            sub="formalizadas"
            loading={polizas.isLoading}
          />
        </div>
      </motion.div>

      {/* ── Alertas operativas ──────────────────────────────── */}
      {!isLoadingStats && (siniestrosAbiertos > 0 || siniestrosEnGestion > 0 || vencimientosCriticos > 0) && (
        <motion.section
          aria-labelledby="sw-sec-atencion"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-2"
        >
          {siniestrosAbiertos > 0 && (
            <OperationalAlert
              severity="warning"
              title={`${siniestrosAbiertos} siniestro${siniestrosAbiertos !== 1 ? 's' : ''} abierto${siniestrosAbiertos !== 1 ? 's' : ''}`}
              description="Sin asignar o sin movimientos recientes"
              actionLabel="Ver siniestros"
              onAction={() => navigate('/siniestros')}
              count={siniestrosAbiertos}
            />
          )}
          {vencimientosCriticos > 0 && (
            <OperationalAlert
              severity="critical"
              title={`${vencimientosCriticos} vencimiento${vencimientosCriticos !== 1 ? 's' : ''} en los próximos 7 días`}
              description="Revisar y notificar a los asegurados"
              actionLabel="Ver pólizas"
              onAction={() => navigate('/polizas')}
              count={vencimientosCriticos}
            />
          )}
        </motion.section>
      )}

      {/* ── Main grid: vencimientos + sidebar ───────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 20, alignItems: 'start' }}>

        {/* Left: vencimientos + acciones */}
        <motion.div
          className="space-y-5"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
        >
          <SwissVencimientos />
          <SwissQuickActions />
        </motion.div>

        {/* Right: actividad */}
        <motion.div
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.28, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
        >
          <SwissActivityFeed />
        </motion.div>
      </div>

    </div>
  );
}

/* ════════════════════════════════════════════════════════════
   ORIGINAL DARK DASHBOARD — kept for dark mode
════════════════════════════════════════════════════════════ */

/* ── Area chart SVG sparkline ────────────────────────────── */
function AreaChart({ color, points }: { color: string; points: string }) {
  const gradId = `ag-${color.replace('#', '')}`;
  const fill = points + ` L200,52 L0,52 Z`;
  return (
    <svg viewBox="0 0 200 52" preserveAspectRatio="none" style={{ width: '100%', height: 52, overflow: 'visible' }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.30" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={fill} fill={`url(#${gradId})`} />
      <path d={points} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

interface KpiCardProps {
  label: string; value: number | string; trend?: string; trendUp?: boolean;
  sub?: string; icon: React.ReactNode; iconColor: string;
  chartColor: string; chartPoints: string; loading?: boolean;
}
function KpiCard({ label, value, trend, trendUp = true, sub, icon, iconColor, chartColor, chartPoints, loading }: KpiCardProps) {
  return (
    <div className="kpi-card">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{
          width: 30, height: 30, borderRadius: 0,
          background: `color-mix(in srgb, ${iconColor} 14%, transparent)`,
          border: `1px solid color-mix(in srgb, ${iconColor} 24%, transparent)`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: iconColor, flexShrink: 0,
        }}>
          {icon}
        </div>
        {trend && (
          <span style={{ fontSize: 12, fontWeight: 600, color: trendUp ? 'var(--sla-safe-text)' : 'var(--sla-breached-text)', display: 'flex', alignItems: 'center', gap: 3 }}>
            {trendUp ? '↑' : '↓'} {trend}
          </span>
        )}
      </div>
      <p style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
        {label}
      </p>
      {loading ? <Sk w={48} h={32} /> : (
        <p style={{ fontSize: 30, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em' }}>
          {value}
        </p>
      )}
      {sub && !loading && <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{sub}</p>}
      <div style={{ marginTop: 14, height: 52 }}>
        <AreaChart color={chartColor} points={chartPoints} />
      </div>
    </div>
  );
}

function OpsBar({ tareas, vencimientos, siniestros, docs }: { tareas: number; vencimientos: number; siniestros: number; docs: number }) {
  if (tareas === 0) return null;
  return (
    <div style={{
      background: 'linear-gradient(90deg, rgba(0,212,255,0.06), rgba(74,140,255,0.04))',
      border: '1px solid rgba(0,212,255,0.13)', borderRadius: 0, padding: '11px 18px',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22, flexWrap: 'wrap', gap: 10,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ color: 'var(--accent-primary)', display: 'flex', alignItems: 'center' }}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
            <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
          </svg>
        </span>
        <div>
          <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{tareas} tarea{tareas !== 1 ? 's' : ''} requieren atención</p>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 1 }}>Revisión requerida antes del cierre del día</p>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {vencimientos > 0 && <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 9px', borderRadius: 0, display: 'flex', alignItems: 'center', gap: 5, background: 'var(--sla-warning-bg)', color: 'var(--sla-warning-text)', border: '1px solid rgba(240,160,32,0.22)' }}>{vencimientos} vencimiento{vencimientos !== 1 ? 's' : ''} crítico{vencimientos !== 1 ? 's' : ''}</span>}
        {siniestros > 0 && <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 9px', borderRadius: 0, display: 'flex', alignItems: 'center', gap: 5, background: 'var(--sla-breached-bg)', color: 'var(--sla-breached-text)', border: '1px solid rgba(224,80,80,0.22)' }}>{siniestros} siniestro{siniestros !== 1 ? 's' : ''} abierto{siniestros !== 1 ? 's' : ''}</span>}
        {docs > 0 && <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 9px', borderRadius: 0, display: 'flex', alignItems: 'center', gap: 5, background: 'var(--claim-reported-bg)', color: 'var(--claim-reported-text)', border: '1px solid rgba(74,140,255,0.22)' }}>{docs} documentos pendientes</span>}
      </div>
    </div>
  );
}

function VencimientosSection() {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery<VencimientosResponse>({
    queryKey: ['reportes', 'vencimientos', 7],
    queryFn: () => api.get('/reportes/vencimientos-proximos?dias=7').then((r) => r.data),
  });
  if (isLoading) return <div className="space-y-2 mt-3">{[1,2,3].map(i => <div key={i} className="h-14 skeleton" style={{ animationDelay: `${i*0.07}s` }} />)}</div>;
  if (!data || data.total === 0) return <div style={{ marginTop: 12, padding: '20px 16px', borderRadius: 0, background: 'var(--surface-record)', border: '1px solid var(--border-subtle)', textAlign: 'center' }}><p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Sin vencimientos en los próximos 7 días</p></div>;
  return (
    <div style={{ marginTop: 10 }}>
      {data.cuotas.map((c) => {
        const dias = diffDays(c.fechaVencimiento);
        const urgentColor = dias <= 3 ? 'var(--sla-breached-text)' : dias <= 7 ? 'var(--sla-warning-text)' : 'var(--text-muted)';
        return (
          <button key={c.id} onClick={() => navigate(`/polizas/${c.poliza.id}`)} className="w-full text-left" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 0, marginBottom: 4, background: 'var(--surface-record)', border: '1px solid var(--border-subtle)', cursor: 'pointer', transition: 'all 0.12s ease', width: '100%' }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(0,212,255,0.05)'; e.currentTarget.style.borderColor = 'rgba(0,212,255,0.18)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'var(--surface-record)'; e.currentTarget.style.borderColor = 'var(--border-subtle)'; }}
          >
            <div style={{ width: 32, height: 32, borderRadius: 0, flexShrink: 0, background: 'rgba(0,212,255,0.09)', color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700 }}>
              {(c.poliza.asegurado ?? '?').slice(0, 2).toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.poliza.asegurado ?? '—'}</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 1 }}>
                <RecordCode value={c.poliza.numeroPoliza} />
                <span style={{ fontSize: 11, color: 'var(--text-faint)' }}>{c.poliza.compania ?? '—'}</span>
              </div>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }}>{formatMoney(c.importe)}</p>
              <p style={{ fontSize: 12, fontWeight: 600, color: urgentColor, marginTop: 1, fontVariantNumeric: 'tabular-nums' }}>{formatDate(c.fechaVencimiento)} · {dias}d</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

const ACTIVITY_ICON_DARK: Record<ActividadTipo, React.ReactNode> = {
  siniestro: <IconSiniestro size={14} />,
  poliza:    <IconPoliza    size={14} />,
  reclamo:   <IconReclamo   size={14} />,
};
function ActivityFeed() {
  const navigate = useNavigate();
  const { items, isLoading } = useActividadReciente(4);
  return (
    <div style={{ background: 'var(--surface-record)', border: '1px solid var(--border-subtle)', borderRadius: 0, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', borderBottom: '1px solid var(--border-subtle)' }}>
        <p style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Actividad reciente</p>
        <span className="animate-pulse-dot" style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--sla-warning-text)', display: 'inline-block' }} />
      </div>
      <div>
        {isLoading && <div style={{ padding: '10px 14px' }}><Sk w="100%" h={36} /></div>}
        {!isLoading && items.length === 0 && (
          <p style={{ padding: '10px 14px', fontSize: 12, color: 'var(--text-faint)' }}>Sin actividad registrada.</p>
        )}
        {items.map((item, i) => (
          <button key={item.href} onClick={() => navigate(item.href)} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, width: '100%', textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer', padding: '10px 14px', borderBottom: i < items.length - 1 ? '1px solid var(--border-subtle)' : 'none' }}>
            <div style={{ width: 28, height: 28, borderRadius: 0, flexShrink: 0, marginTop: 1, background: 'rgba(0,212,255,0.08)', border: '1px solid rgba(0,212,255,0.15)', color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{ACTIVITY_ICON_DARK[item.tipo]}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.3 }}>{item.titulo}</p>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 1 }}>{item.detalle}</p>
            </div>
            <span style={{ fontSize: 11, color: 'var(--text-faint)', flexShrink: 0, marginTop: 2 }}>{haceCuanto(item.fecha)}</span>
          </button>
        ))}
      </div>
      <div style={{ padding: '8px 14px', borderTop: '1px solid var(--border-subtle)' }}>
        <button onClick={() => navigate('/siniestros')} style={{ width: '100%', textAlign: 'center', fontSize: 12, fontWeight: 600, color: 'var(--accent-primary)', background: 'none', border: 'none', cursor: 'pointer', padding: '4px 0' }}>Ver historial completo</button>
      </div>
    </div>
  );
}

function QuickActions() {
  const navigate = useNavigate();
  const items = [
    { label: 'Nuevo asegurado',    icon: <IconAsegurado size={18} />, to: '/asegurados' },
    { label: 'Nueva póliza',       icon: <IconPoliza    size={18} />, to: '/polizas'    },
    { label: 'Reportar siniestro', icon: <IconSiniestro size={18} />, to: '/siniestros' },
    { label: 'Nuevo reclamo',      icon: <IconReclamo   size={18} />, to: '/reclamos'   },
  ];
  return (
    <div style={{ background: 'var(--surface-record)', border: '1px solid var(--border-subtle)', borderRadius: 0, overflow: 'hidden' }}>
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border-subtle)' }}>
        <p style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Accesos rápidos</p>
      </div>
      <div style={{ padding: 8, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        {items.map(item => (
          <button key={item.to} onClick={() => navigate(item.to)} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '14px 8px', borderRadius: 0, background: 'var(--surface-panel)', border: '1px solid var(--border-subtle)', cursor: 'pointer', transition: 'all 0.12s ease', color: 'var(--text-muted)' }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(0,212,255,0.06)'; e.currentTarget.style.borderColor = 'rgba(0,212,255,0.20)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'var(--surface-panel)'; e.currentTarget.style.borderColor = 'var(--border-subtle)'; }}
          >
            <span style={{ color: 'var(--accent-primary)' }}>{item.icon}</span>
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'center', lineHeight: 1.3 }}>{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── Dark dashboard for org/productor ───────────────────── */
function DarkDashboard() {
  const { user } = useAuth();
  const primerNombre = user?.nombre?.split(' ')[0] ?? '';
  const navigate = useNavigate();

  const cartera = useQuery<CarteraResponse>({
    queryKey: ['reportes', 'cartera'],
    queryFn: () => api.get('/reportes/cartera-asegurados').then((r) => r.data),
  });
  const siniestros = useQuery<SiniestrosResponse>({
    queryKey: ['reportes', 'siniestros'],
    queryFn: () => api.get('/reportes/siniestros').then((r) => r.data),
  });
  const polizas = useQuery<PolizasResponse>({
    queryKey: ['reportes', 'polizas'],
    queryFn: () => api.get('/reportes/polizas').then((r) => r.data),
  });
  const vencimientos = useQuery<VencimientosResponse>({
    queryKey: ['reportes', 'vencimientos', 7],
    queryFn: () => api.get('/reportes/vencimientos-proximos?dias=7').then((r) => r.data),
  });

  const isLoadingStats = cartera.isLoading || siniestros.isLoading;
  const siniestrosAbiertos  = siniestros.data?.porEstado[EstadoSiniestro.ABIERTO]    ?? 0;
  const siniestrosEnGestion = siniestros.data?.porEstado[EstadoSiniestro.EN_GESTION] ?? 0;
  const polizasActivas      = polizas.data?.porEstado[EstadoPoliza.ACTIVA]           ?? 0;
  const vencimientosCriticos = vencimientos.data?.total                              ?? 0;
  const totalTareas = siniestrosAbiertos + vencimientosCriticos;
  const series = kpiSeries(polizas.data, siniestros.data, vencimientos.data);

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
          {new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}
        </p>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2, letterSpacing: '-0.02em' }}>Bienvenido/a, {primerNombre}</h1>
          {!isLoadingStats && totalTareas > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 10px', borderRadius: 0, background: 'var(--sla-warning-bg)', color: 'var(--sla-warning-text)', border: '1px solid rgba(240,160,32,0.28)', fontSize: 12, fontWeight: 700 }}>
              {totalTareas} tareas requieren atención
            </span>
          )}
        </div>
        {!isLoadingStats && (
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.5 }}>
            {vencimientosCriticos > 0 && <span><span style={{ color: 'var(--sla-breached-text)', fontWeight: 600 }}>{vencimientosCriticos} vencimiento{vencimientosCriticos !== 1 ? 's' : ''} esta semana</span>{siniestrosAbiertos > 0 && <span style={{ color: 'var(--text-faint)' }}> · </span>}</span>}
            {siniestrosAbiertos > 0 && <span style={{ color: 'var(--sla-warning-text)', fontWeight: 600 }}>{siniestrosAbiertos} siniestro{siniestrosAbiertos !== 1 ? 's' : ''} abierto{siniestrosAbiertos !== 1 ? 's' : ''}</span>}
            {totalTareas === 0 && <span style={{ color: 'var(--sla-safe-text)', fontWeight: 600 }}>Sin tareas pendientes urgentes</span>}
          </p>
        )}
      </motion.div>

      {!isLoadingStats && <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}><OpsBar tareas={totalTareas} vencimientos={vencimientosCriticos} siniestros={siniestrosAbiertos} docs={0} /></motion.div>}

      {!isLoadingStats && (siniestrosAbiertos > 0 || siniestrosEnGestion > 0 || vencimientosCriticos > 0) && (
        <motion.section initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}>
          <h2 style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Atención requerida</h2>
          <div className="space-y-2">
            {siniestrosAbiertos > 0 && <OperationalAlert severity="warning" title={`${siniestrosAbiertos} siniestro${siniestrosAbiertos !== 1 ? 's' : ''} abierto${siniestrosAbiertos !== 1 ? 's' : ''}`} description="Sin asignar o sin movimientos recientes" actionLabel="Ver siniestros" onAction={() => navigate('/siniestros')} count={siniestrosAbiertos} />}
            {siniestrosEnGestion > 0 && <OperationalAlert severity="info" title={`${siniestrosEnGestion} siniestro${siniestrosEnGestion !== 1 ? 's' : ''} en gestión`} description="Requieren seguimiento activo" actionLabel="Ver detalle" onAction={() => navigate('/siniestros')} count={siniestrosEnGestion} />}
            {vencimientosCriticos > 0 && <OperationalAlert severity="critical" title={`${vencimientosCriticos} vencimiento${vencimientosCriticos !== 1 ? 's' : ''} en los próximos 7 días`} description="Revisar y notificar a los asegurados" actionLabel="Ver pólizas" onAction={() => navigate('/polizas')} count={vencimientosCriticos} />}
          </div>
        </motion.section>
      )}

      <motion.section initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}>
        <h2 style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>Indicadores generales</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
          <KpiCard label="Cartera asegurados" value={cartera.data?.total ?? 0} trend={`${series.conCobertura} con póliza vigente`} trendUp={true} sub="Total en cartera" icon={<IconAsegurado size={14} />} iconColor="#00d4ff" chartColor="#00d4ff" chartPoints={series.asegurados} loading={isLoadingStats || polizas.isLoading} />
          <KpiCard label="Pólizas activas" value={polizasActivas} trend={`${series.pctEnVigor}% del total`} trendUp={true} icon={<IconPoliza size={14} />} iconColor="#10c97a" chartColor="#10c97a" chartPoints={series.polizas} loading={polizas.isLoading} />
          <KpiCard label="Siniestros abiertos" value={siniestrosAbiertos} trend={siniestrosAbiertos > 0 ? `${siniestrosEnGestion} en gestión` : 'Sin pendientes'} trendUp={false} sub={siniestrosAbiertos > 0 ? 'Requieren atención' : undefined} icon={<IconSiniestro size={14} />} iconColor="#f0a020" chartColor="#f0a020" chartPoints={series.siniestros} loading={siniestros.isLoading} />
          <KpiCard label="Vencimientos 7 días" value={vencimientosCriticos} trend={vencimientosCriticos > 0 ? 'Revisar urgente' : 'Sin vencimientos'} trendUp={false} icon={<IconVencimiento size={14} />} iconColor="#e05050" chartColor="#e05050" chartPoints={series.vencimientos} loading={vencimientos.isLoading} />
        </div>
      </motion.section>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 20, alignItems: 'start' }}>
        <motion.section initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <h2 style={{ fontSize: 18, fontWeight: 600, color: 'var(--text-primary)' }}>Próximos vencimientos</h2>
            <button onClick={() => navigate('/polizas')} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600, color: 'var(--accent-primary)', background: 'none', border: 'none', cursor: 'pointer' }}>Ver todo <IconArrowRight size={12} /></button>
          </div>
          <VencimientosSection />
        </motion.section>
        <motion.div className="space-y-4" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.28, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}>
          <ActivityFeed />
          <QuickActions />
        </motion.div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════
   Dashboard Asegurado — unchanged
════════════════════════════════════════════════════════════ */
interface PolizaAseg { id: string; numeroPoliza: string; estado: EstadoPoliza; compania: { nombre: string } | null }
interface SiniestroAseg { id: string; tipo: string; estado: EstadoSiniestro; fechaOcurrencia: string }
interface ReclamoAseg { id: string; tipo: string; estado: EstadoReclamo; fechaApertura: string }

function DashboardAsegurado() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const primerNombre = user?.nombre?.split(' ')[0] ?? '';

  const polizas = useQuery<PolizaAseg[]>({ queryKey: ['mis-polizas'], queryFn: () => api.get('/polizas').then((r) => r.data) });
  const siniestros = useQuery<SiniestroAseg[]>({ queryKey: ['mis-siniestros'], queryFn: () => api.get('/siniestros').then((r) => r.data) });
  const reclamos = useQuery<ReclamoAseg[]>({ queryKey: ['mis-reclamos'], queryFn: () => api.get('/reclamos').then((r) => r.data) });

  const polizasActivas = polizas.data?.filter(p => p.estado === EstadoPoliza.ACTIVA).length ?? 0;
  const sinAbiertos    = siniestros.data?.filter(s => s.estado === EstadoSiniestro.ABIERTO || s.estado === EstadoSiniestro.EN_GESTION).length ?? 0;
  const recAbiertos    = reclamos.data?.filter(r => r.estado === EstadoReclamo.ABIERTO || r.estado === EstadoReclamo.EN_GESTION).length ?? 0;
  const isLoading      = polizas.isLoading || siniestros.isLoading || reclamos.isLoading;

  const kpis = [
    { label: 'Pólizas activas',    value: polizas.isLoading ? null : polizasActivas, icon: <IconPoliza    size={16} />, iconColor: '#10c97a', to: '/polizas'    },
    { label: 'Siniestros abiertos', value: siniestros.isLoading ? null : sinAbiertos, icon: <IconSiniestro size={16} />, iconColor: '#f0a020', to: '/siniestros' },
    { label: 'Reclamos activos',   value: reclamos.isLoading ? null : recAbiertos,   icon: <IconReclamo   size={16} />, iconColor: '#e05050', to: '/reclamos'   },
  ];

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
          {new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}
        </p>
        <h1 style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2, letterSpacing: '-0.02em' }}>Bienvenido/a, {primerNombre}</h1>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>Este es el resumen de tu cobertura y trámites activos.</p>
      </motion.div>
      <motion.div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}>
        {kpis.map(k => (
          <button key={k.to} onClick={() => navigate(k.to)} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '18px 20px', borderRadius: 0, textAlign: 'left', cursor: 'pointer', background: 'var(--surface-record)', border: '1px solid var(--border-subtle)', transition: 'border-color 0.15s' }}
            onMouseEnter={e => (e.currentTarget.style.borderColor = k.iconColor + '55')}
            onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border-subtle)')}
          >
            <div style={{ width: 40, height: 40, borderRadius: 0, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: k.iconColor + '18', color: k.iconColor, border: `1px solid ${k.iconColor}30` }}>{k.icon}</div>
            <div>
              <p style={{ fontSize: 24, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1 }}>{k.value === null ? <Sk w={32} h={24} /> : k.value}</p>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>{k.label}</p>
            </div>
          </button>
        ))}
      </motion.div>
      {!isLoading && (sinAbiertos > 0 || recAbiertos > 0) && (
        <motion.div className="space-y-2" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}>
          <h2 style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Trámites en curso</h2>
          {sinAbiertos > 0 && <OperationalAlert severity="warning" title={`${sinAbiertos} siniestro${sinAbiertos !== 1 ? 's' : ''} en curso`} description="Podés ver el estado y agregar comentarios" actionLabel="Ver siniestros" onAction={() => navigate('/siniestros')} count={sinAbiertos} />}
          {recAbiertos > 0 && <OperationalAlert severity="info" title={`${recAbiertos} reclamo${recAbiertos !== 1 ? 's' : ''} activo${recAbiertos !== 1 ? 's' : ''}`} description="Tu productor está gestionando tu reclamo" actionLabel="Ver reclamos" onAction={() => navigate('/reclamos')} count={recAbiertos} />}
        </motion.div>
      )}
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: 'var(--text-primary)' }}>Mis pólizas</h2>
          <button onClick={() => navigate('/polizas')} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600, color: 'var(--accent-primary)', background: 'none', border: 'none', cursor: 'pointer' }}>Ver todo <IconArrowRight size={12} /></button>
        </div>
        <div style={{ background: 'var(--surface-record)', border: '1px solid var(--border-subtle)', borderRadius: 0, overflow: 'hidden' }}>
          {polizas.isLoading && <div style={{ padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>{[1,2,3].map(i => <Sk key={i} w="100%" h={20} />)}</div>}
          {!polizas.isLoading && (!polizas.data || polizas.data.length === 0) && <p style={{ padding: '24px 20px', fontSize: 14, color: 'var(--text-faint)', textAlign: 'center' }}>Sin pólizas registradas.</p>}
          {(polizas.data ?? []).slice(0, 5).map((p, i) => (
            <div key={p.id} onClick={() => navigate('/polizas')} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 20px', cursor: 'pointer', borderTop: i > 0 ? '1px solid var(--border-subtle)' : undefined }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-panel)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ color: '#10c97a' }}><IconPoliza size={14} /></span>
                <div>
                  <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{p.numeroPoliza}</p>
                  <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{p.compania?.nombre ?? '—'}</p>
                </div>
              </div>
              <span className={cn(cls.badge, p.estado === EstadoPoliza.ACTIVA ? cls.badgeGreen : p.estado === EstadoPoliza.SUSPENDIDA ? cls.badgeAmber : cls.badgeRed)}>{p.estado}</span>
            </div>
          ))}
        </div>
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}>
        <h2 style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Accesos rápidos</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {[
            { label: 'Reportar siniestro', icon: <IconSiniestro size={18} />, to: '/siniestros', color: '#f0a020' },
            { label: 'Hacer un reclamo',   icon: <IconReclamo   size={18} />, to: '/reclamos',   color: '#e05050' },
            { label: 'Ver mis bienes',     icon: <IconPoliza    size={18} />, to: '/bienes',     color: '#00d4ff' },
          ].map(item => (
            <button key={item.to} onClick={() => navigate(item.to)} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '18px 12px', borderRadius: 0, cursor: 'pointer', background: 'var(--surface-record)', border: '1px solid var(--border-subtle)', transition: 'all 0.12s ease', color: 'var(--text-muted)' }}
              onMouseEnter={e => { e.currentTarget.style.background = item.color + '10'; e.currentTarget.style.borderColor = item.color + '40'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'var(--surface-record)'; e.currentTarget.style.borderColor = 'var(--border-subtle)'; }}
            >
              <span style={{ color: item.color }}>{item.icon}</span>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'center' }}>{item.label}</span>
            </button>
          ))}
        </div>
      </motion.div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════
   Dashboard Page — entry point
   Light mode → SwissDashboard
   Dark mode  → DarkDashboard (original)
════════════════════════════════════════════════════════════ */
export default function DashboardPage() {
  const { isAsegurado } = useAuth();
  const { dark } = useDarkMode();

  if (isAsegurado) return <DashboardAsegurado />;
  if (dark) return <DarkDashboard />;
  return <SwissDashboard />;
}
