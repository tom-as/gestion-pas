import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { EstadoPoliza, EstadoReclamo, EstadoSiniestro, type TipoBien } from '@gestion-pas/types';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { cn, cls, estadoPolicaBadge } from '@/lib/cn';
import { descripcionBien, etiqueta } from '@/lib/etiquetas';
import { diasHasta, enDias, partesFecha } from '@/lib/fechas';
import { formatDate, formatImporte } from '@/lib/format';
import PasosEstado from '@/components/PasosEstado';

/* ── Respuestas de la API ───────────────────────────────── */
interface Siniestro {
  id: string; tipo: string; estado: EstadoSiniestro; fechaOcurrencia: string;
  asegurado: { nombre: string }; compania: { nombre: string };
}
interface Poliza {
  id: string; numeroPoliza: string; estado: EstadoPoliza; vigenciaFin: string; importeCuotaVigente: number;
  compania: { nombre: string };
  bien: { tipo: TipoBien; marca?: string | null; modelo?: string | null; patente?: string | null };
}
interface Reclamo { id: string; tipo: string; estado: EstadoReclamo; fechaApertura: string }
interface Vencimientos {
  total: number;
  cuotas: {
    id: string; importe: number; fechaVencimiento: string;
    poliza: { id: string; numeroPoliza: string; asegurado?: string | null; compania?: string | null };
  }[];
}
interface Volumen { productores: { id: string; nombre: string; polizasActivas: number; totalImporteCuotasMes: number }[] }

const DIAS_VENCIMIENTO = 30;
const MAX_TRAMITES = 6;
const enCurso = (s: { estado: string }) => s.estado === EstadoSiniestro.ABIERTO || s.estado === EstadoSiniestro.EN_GESTION;
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/* ── Siniestros en curso ────────────────────────────────── */
function ListaSiniestros({ siniestros, mostrarAsegurado }: { siniestros: Siniestro[]; mostrarAsegurado: boolean }) {
  // Primero los que nadie tomó; dentro de cada estado, el más reciente
  const enLista = siniestros.filter(enCurso).sort((a, b) =>
    Number(b.estado === EstadoSiniestro.ABIERTO) - Number(a.estado === EstadoSiniestro.ABIERTO)
    || b.fechaOcurrencia.localeCompare(a.fechaOcurrencia));

  return (
    <>
      <ul className="border-t border-[var(--linea-fondo)]">
        {enLista.slice(0, MAX_TRAMITES).map((s) => (
          <li key={s.id} className="border-b border-[var(--linea-fondo)]">
            <Link to={`/siniestros/${s.id}`} className="group grid grid-cols-[minmax(0,1fr)_104px] items-center gap-x-5 gap-y-1 py-4 sm:grid-cols-[minmax(0,1fr)_110px_150px] sm:py-5">
              <span className="min-w-0">
                <span className="block text-xl font-black leading-tight group-hover:underline sm:text-2xl">{etiqueta(s.tipo)}</span>
                <span className="block">{mostrarAsegurado ? `${s.asegurado.nombre}, ${s.compania.nombre}` : s.compania.nombre}</span>
                <span className="text-mut sm:hidden">{formatDate(s.fechaOcurrencia)}</span>
              </span>
              <span className="hidden text-mut sm:block">{formatDate(s.fechaOcurrencia)}</span>
              <PasosEstado estado={s.estado} />
            </Link>
          </li>
        ))}
      </ul>
      {enLista.length > MAX_TRAMITES && (
        <Link to="/siniestros" className="enlace mt-4 inline-block py-2">Ver los {enLista.length} siniestros en curso</Link>
      )}
    </>
  );
}

function tituloSiniestros(siniestros: Siniestro[]): string {
  const abiertos = siniestros.filter((s) => s.estado === EstadoSiniestro.ABIERTO).length;
  if (abiertos > 0) return plural(abiertos, 'siniestro abierto', 'siniestros abiertos');
  const gestion = siniestros.filter(enCurso).length;
  if (gestion > 0) return plural(gestion, 'siniestro en gestión', 'siniestros en gestión');
  return 'Sin siniestros abiertos';
}

function Encabezado({ siniestros }: { siniestros?: Siniestro[] }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-6">
      {siniestros
        ? <h1 className="titulo max-w-[11ch]">{tituloSiniestros(siniestros)}</h1>
        : <div aria-label="Cargando" className="skeleton h-32 w-72" />}
      <Link to="/siniestros/nuevo" className={cn(cls.btn, cls.btnMd, cls.btnPrimary, 'w-full sm:w-auto')}>Nuevo siniestro</Link>
    </div>
  );
}

function ErrorCarga() {
  return <p role="alert" className={cls.aviso}>No se pudieron cargar los datos. Revisá la conexión y recargá la página.</p>;
}

const COLUMNAS = 'flex flex-wrap gap-x-14 gap-y-10 pb-11';

/* ── Organizador y productor ────────────────────────────── */
function InicioCartera() {
  const { isOrganizador } = useAuth();
  const siniestros = useQuery<Siniestro[]>({ queryKey: ['siniestros'], queryFn: () => api.get('/siniestros').then((r) => r.data) });
  const polizas = useQuery<Poliza[]>({ queryKey: ['polizas'], queryFn: () => api.get('/polizas').then((r) => r.data) });
  const cartera = useQuery<{ total: number }>({ queryKey: ['reportes', 'cartera'], queryFn: () => api.get('/reportes/cartera-asegurados').then((r) => r.data) });
  const volumen = useQuery<Volumen>({ queryKey: ['reportes', 'comisiones'], queryFn: () => api.get('/reportes/comisiones').then((r) => r.data) });
  const vencimientos = useQuery<Vencimientos>({
    queryKey: ['reportes', 'vencimientos', DIAS_VENCIMIENTO],
    queryFn: () => api.get(`/reportes/vencimientos-proximos?dias=${DIAS_VENCIMIENTO}`).then((r) => r.data),
  });

  const productores = [...(volumen.data?.productores ?? [])].sort((a, b) => b.totalImporteCuotasMes - a.totalImporteCuotasMes);
  const total = productores.reduce((s, p) => s + p.totalImporteCuotasMes, 0);
  const activas = productores.reduce((s, p) => s + p.polizasActivas, 0);
  const mayor = productores[0]?.totalImporteCuotasMes || 1;
  const fallo = [siniestros, polizas, cartera, volumen, vencimientos].some((q) => q.isError);

  /** La vigencia termina dentro del mismo plazo que se está mirando */
  function terminaVigencia(polizaId: string) {
    const p = polizas.data?.find((x) => x.id === polizaId);
    return !!p && diasHasta(p.vigenciaFin) <= DIAS_VENCIMIENTO;
  }

  return (
    <div>
      <div>
        {fallo && <div className="mb-6"><ErrorCarga /></div>}
        <div className={COLUMNAS}>
          <section className="min-w-0 flex-[999_1_560px]">
            <Encabezado siniestros={siniestros.data} />
            {siniestros.data && <ListaSiniestros siniestros={siniestros.data} mostrarAsegurado />}
          </section>

          <aside className="panel flex min-w-0 flex-[1_1_330px] flex-col justify-between gap-10 p-6 sm:p-[30px]">
            <div>
              <p className="text-mut">Volumen mensual</p>
              <p className="cifra">{volumen.data ? formatImporte(total) : '—'}</p>
              <p>{plural(activas, 'póliza activa', 'pólizas activas')}, {plural(cartera.data?.total ?? 0, 'asegurado', 'asegurados')}</p>
            </div>
            {isOrganizador && productores.length > 0 && (
              <div>
                <h2 className="subtitulo mb-3">Por productor</h2>
                <ul>
                  {productores.slice(0, 5).map((p) => (
                    <li key={p.id} className="border-t border-linea py-3.5">
                      <p className="flex justify-between gap-4"><span>{p.nombre}</span><strong>{formatImporte(p.totalImporteCuotasMes)}</strong></p>
                      <div aria-hidden="true" className="mt-2 h-2 bg-suave">
                        <div className="h-full bg-ink" style={{ width: `${(p.totalImporteCuotasMes / mayor) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </div>

      <section className="banda banda-final">
        <h2 className="subtitulo mb-5">Vencen en {DIAS_VENCIMIENTO} días</h2>
        {vencimientos.data?.total === 0 && <p className="text-mut">Ninguna cuota vence en los próximos {DIAS_VENCIMIENTO} días.</p>}
        <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))]">
          {vencimientos.data?.cuotas.map((c) => {
            const { dia, mes } = partesFecha(c.fechaVencimiento);
            const dias = diasHasta(c.fechaVencimiento);
            const urgente = dias <= 7;
            return (
              <li key={c.id}>
                <Link to={`/polizas/${c.poliza.id}`} className={cn('group block border-t-[3px] pt-3', urgente ? 'border-alerta' : 'border-ink')}>
                  <span className="flex items-baseline justify-between gap-4">
                    <span className="text-[30px] font-black leading-tight"><span className="text-[54px] tracking-[-.03em]">{dia}</span> {mes}</span>
                    <span className={urgente ? 'font-bold text-alerta' : 'text-mut'}>{enDias(dias)}</span>
                  </span>
                  <span className="mt-2 flex items-baseline justify-between gap-4">
                    <strong className="group-hover:underline">{c.poliza.asegurado ?? c.poliza.numeroPoliza}</strong>
                    <strong className="text-lg">{formatImporte(c.importe)}</strong>
                  </span>
                  <span className="block text-mut">{c.poliza.compania}</span>
                  <span className="block text-mut">{terminaVigencia(c.poliza.id) ? 'Cuota y vigencia' : 'Cuota'}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

/* ── Asegurado ──────────────────────────────────────────── */
function InicioAsegurado() {
  const siniestros = useQuery<Siniestro[]>({ queryKey: ['siniestros'], queryFn: () => api.get('/siniestros').then((r) => r.data) });
  const polizas = useQuery<Poliza[]>({ queryKey: ['polizas'], queryFn: () => api.get('/polizas').then((r) => r.data) });
  const reclamos = useQuery<Reclamo[]>({ queryKey: ['reclamos'], queryFn: () => api.get('/reclamos').then((r) => r.data) });

  const activas = polizas.data?.filter((p) => p.estado === EstadoPoliza.ACTIVA) ?? [];
  const cuotas = activas.reduce((s, p) => s + Number(p.importeCuotaVigente), 0);
  const reclamosEnCurso = reclamos.data?.filter(enCurso) ?? [];
  const fallo = siniestros.isError || polizas.isError || reclamos.isError;

  return (
    <div>
      <div>
        {fallo && <div className="mb-6"><ErrorCarga /></div>}
        <div className={COLUMNAS}>
          <section className="min-w-0 flex-[999_1_560px]">
            <Encabezado siniestros={siniestros.data} />
            {siniestros.data && siniestros.data.some(enCurso) && <ListaSiniestros siniestros={siniestros.data} mostrarAsegurado={false} />}
          </section>
          <aside className="panel min-w-0 flex-[1_1_330px] self-start p-6 sm:p-[30px]">
            <p className="text-mut">Tus cuotas vigentes</p>
            <p className="cifra">{polizas.data ? formatImporte(cuotas) : '—'}</p>
            <p>{plural(activas.length, 'póliza activa', 'pólizas activas')}</p>
          </aside>
        </div>
      </div>

      <section className="banda banda-final">
        <div className="flex flex-wrap gap-x-16 gap-y-10">
          <div className="min-w-0 flex-[3_1_420px]">
            <h2 className="subtitulo mb-3">Mis pólizas</h2>
            {polizas.data?.length === 0 && <p className="text-mut">No tenés pólizas registradas.</p>}
            <ul>
              {polizas.data?.map((p) => (
                <li key={p.id} className="border-t border-linea">
                  <Link to={`/polizas/${p.id}`} className="group flex items-baseline justify-between gap-4 py-4">
                    <span>
                      <strong className="block text-lg group-hover:underline">{descripcionBien(p.bien)}</strong>
                      <span className="text-mut">{p.numeroPoliza}, {p.compania.nombre}</span>
                    </span>
                    <span className="text-right">
                      <strong className="block text-lg">{formatImporte(p.importeCuotaVigente)}</strong>
                      <span className={estadoPolicaBadge[p.estado]}>{etiqueta(p.estado)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0 flex-[2_1_300px]">
            <h2 className="subtitulo mb-3">Reclamos en curso</h2>
            {reclamosEnCurso.length === 0 && <p className="border-t border-linea py-4 text-mut">No tenés reclamos en curso.</p>}
            <ul>
              {reclamosEnCurso.map((r) => (
                <li key={r.id} className="border-t border-linea">
                  <Link to={`/reclamos/${r.id}`} className="group grid grid-cols-[minmax(0,1fr)_120px] items-center gap-4 py-4">
                    <span><strong className="block text-lg group-hover:underline">{etiqueta(r.tipo)}</strong><span className="text-mut">{formatDate(r.fechaApertura)}</span></span>
                    <PasosEstado estado={r.estado} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  const { isAsegurado } = useAuth();
  return isAsegurado ? <InicioAsegurado /> : <InicioCartera />;
}
