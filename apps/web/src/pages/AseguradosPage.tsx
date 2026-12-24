import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import api from '@/lib/api';
import { Campo, PieFormulario } from '@/components/Campo';
import { Encabezado } from '@/components/Pagina';
import Ventana from '@/components/Ventana';
import { cls, cn } from '@/lib/cn';
import { hoyISO } from '@/lib/fechas';
import { fechaNoFutura } from '@/lib/zod';
import { useAuth } from '@/context/AuthContext';
import { UserRole } from '@gestion-pas/types';

/* ── Types ───────────────────────────────────────────────── */
interface Productor { id: string; nombre: string }
interface Asegurado {
  id: string; nombre: string; dniCuil: string;
  telefono: string | null; email: string | null;
  fechaNacimiento: string | null; productor: Productor;
}

type SortField = 'nombre' | 'dniCuil' | 'productor';
type SortDir   = 'asc' | 'desc';

/* ── Form schema ─────────────────────────────────────────── */
const schema = z.object({
  nombre:           z.string().min(2, 'Requerido'),
  dniCuil:          z.string().min(7, 'Mínimo 7 caracteres'),
  telefono:         z.string().optional(),
  email:            z.string().email('Email inválido').optional().or(z.literal('')),
  direccion:        z.string().optional(),
  codigoPostal:     z.string().optional(),
  fechaNacimiento:  fechaNoFutura().optional(),
  productorId:      z.string().uuid('Seleccioná un productor'),
});
type FormValues = z.infer<typeof schema>;

/* ── Nuevo asegurado form ────────────────────────────────── */
function AseguradoForm({ onClose, productores }: { onClose: () => void; productores: Productor[] }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  // Un productor da de alta asegurados solo en su propia cartera
  const fixedProductorId = user?.productorId ?? null;
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { productorId: fixedProductorId ?? '' } });

  const mutation = useMutation({
    mutationFn: (data: FormValues) => api.post('/asegurados', data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['asegurados'] }); onClose(); },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setServerError(msg ?? 'Ocurrió un error.');
    },
  });

  return (
    <Ventana titulo="Nuevo asegurado" onClose={onClose}>
          <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo label="Nombre completo *" error={errors.nombre?.message} full>
                <input className={cn(cls.input, errors.nombre && cls.inputError)} maxLength={200} {...register('nombre')} />
              </Campo>
              <Campo label="DNI / CUIL *" error={errors.dniCuil?.message}>
                <input className={cn(cls.input, errors.dniCuil && cls.inputError)} maxLength={20} {...register('dniCuil')} />
              </Campo>
              <Campo label="Fecha de nacimiento" error={errors.fechaNacimiento?.message}>
                <input type="date" max={hoyISO()} className={cls.input} {...register('fechaNacimiento')} />
              </Campo>
              <Campo label="Teléfono">
                <input className={cls.input} maxLength={30} {...register('telefono')} />
              </Campo>
              <Campo label="Email" error={errors.email?.message}>
                <input type="email" className={cn(cls.input, errors.email && cls.inputError)} maxLength={200} {...register('email')} />
              </Campo>
              <Campo label="Dirección" full>
                <input className={cls.input} maxLength={300} {...register('direccion')} />
              </Campo>
              <Campo label="Código postal">
                <input className={cls.input} maxLength={10} {...register('codigoPostal')} />
              </Campo>
              <Campo label="Productor *" error={errors.productorId?.message}>
                {fixedProductorId ? (
                  <>
                    <input type="hidden" {...register('productorId')} />
                    <input className={cls.input} readOnly value={user?.nombre ?? ''} />
                  </>
                ) : (
                  <select className={cn(cls.select, errors.productorId && cls.inputError)} {...register('productorId')}>
                    <option value="">Seleccionar…</option>
                    {productores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </select>
                )}
              </Campo>
            </div>
            <PieFormulario onClose={onClose} guardando={isSubmitting} error={serverError} />
          </form>
    </Ventana>
  );
}

/* ── Cuotas pagas ────────────────────────────────────────── */
interface AseguradoStats { cuotasTotal: number; pctCuotasPagas: number | null }

function CuotasPagas({ aseguradoId }: { aseguradoId: string }) {
  const { data, isLoading } = useQuery<AseguradoStats>({
    queryKey: ['asegurado-stats', aseguradoId],
    queryFn: () => api.get(`/asegurados/${aseguradoId}/stats`).then((r) => r.data),
    staleTime: 60_000,
  });

  if (isLoading) return <span className="skeleton inline-block h-4 w-16" />;
  const pct = data?.pctCuotasPagas;
  if (pct === null || pct === undefined || data?.cuotasTotal === 0) return <span className="text-mut">Sin cuotas</span>;

  return (
    <span className="inline-flex items-center gap-3">
      <span aria-hidden="true" className="hidden h-2 w-14 bg-[var(--barra-vacia)] md:block">
        <span className={cn('block h-full', pct < 50 ? 'bg-senal' : 'bg-ink')} style={{ width: `${pct}%` }} />
      </span>
      <span className={pct < 50 ? 'font-bold text-alerta' : undefined}>{pct}%</span>
    </span>
  );
}

/* ── Encabezado de columna que ordena ────────────────────── */
function ColumnaOrdenable({ field, current, dir, onSort, children }: {
  field: SortField; current: SortField; dir: SortDir;
  onSort: (f: SortField) => void; children: React.ReactNode;
}) {
  const activa = field === current;
  return (
    <th scope="col" aria-sort={activa ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => onSort(field)} className={cn('-my-2 inline-flex min-h-11 items-center gap-1.5 hover:text-ink', activa && 'font-bold text-ink')}>
        {children}
        <span aria-hidden="true">{!activa ? '↕' : dir === 'asc' ? '↑' : '↓'}</span>
      </button>
    </th>
  );
}

/* ════════════════════════════════════════════════════════════
   AseguradosPage
════════════════════════════════════════════════════════════ */
export default function AseguradosPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [search,          setSearch]          = useState('');
  // En la URL, para llegar desde la cartera de un productor
  const [searchParams, setSearchParams] = useSearchParams();
  const productorFilter = searchParams.get('productor') ?? '';
  const [showForm,        setShowForm]        = useState(false);
  const [sortField,       setSortField]       = useState<SortField>('nombre');
  const [sortDir,         setSortDir]         = useState<SortDir>('asc');

  const canManage = user?.perfil === UserRole.ORGANIZADOR || user?.perfil === UserRole.PRODUCTOR;

  const { data: asegurados = [], isLoading } = useQuery<Asegurado[]>({
    queryKey: ['asegurados', search],
    queryFn: () => api.get(`/asegurados${search ? `?search=${encodeURIComponent(search)}` : ''}`).then((r) => r.data),
  });
  const { data: productores = [] } = useQuery<Productor[]>({
    queryKey: ['productores'],
    queryFn: () => api.get('/productores').then((r) => r.data),
    // Solo ORGANIZADOR puede listar todos los productores para el filtro
    enabled: user?.perfil === UserRole.ORGANIZADOR,
  });

  /* Sort + filter local */
  const rows = useMemo(() => {
    let list = [...asegurados];
    if (productorFilter) {
      list = list.filter(a => a.productor?.id === productorFilter);
    }
    list.sort((a, b) => {
      let va = '', vb = '';
      if (sortField === 'nombre')    { va = a.nombre;              vb = b.nombre; }
      if (sortField === 'dniCuil')   { va = a.dniCuil;             vb = b.dniCuil; }
      if (sortField === 'productor') { va = a.productor?.nombre ?? ''; vb = b.productor?.nombre ?? ''; }
      return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
    });
    return list;
  }, [asegurados, productorFilter, sortField, sortDir]);

  function handleSort(field: SortField) {
    if (field === sortField) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  }

  // ASEGURADO: redirigir directamente a su perfil propio en lugar del listado
  // (puesto después de todos los hooks para respetar las reglas de React)
  if (user?.perfil === UserRole.ASEGURADO && user.aseguradoId) {
    return <Navigate to={`/asegurados/${user.aseguradoId}`} replace />;
  }

  return (
    <div>
      <Encabezado titulo="Asegurados">
        {canManage && (
          <button type="button" onClick={() => setShowForm(true)} className={cn(cls.btn, cls.btnMd, cls.btnPrimary)}>Nuevo asegurado</button>
        )}
      </Encabezado>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <input type="search" aria-label="Buscar asegurado" placeholder="Nombre o DNI" value={search}
          onChange={(e) => setSearch(e.target.value)} className={cn(cls.input, 'sm:max-w-80')} />
        {user?.perfil === UserRole.ORGANIZADOR && (
          <select aria-label="Filtrar por productor" value={productorFilter} onChange={(e) => setSearchParams(e.target.value ? { productor: e.target.value } : {}, { replace: true })} className={cn(cls.select, 'sm:max-w-72')}>
            <option value="">Todos los productores</option>
            {productores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        )}
      </div>

      <div className="surface">
        <table className={cls.table}>
          <thead>
            <tr>
              <ColumnaOrdenable field="nombre" current={sortField} dir={sortDir} onSort={handleSort}>Asegurado</ColumnaOrdenable>
              <ColumnaOrdenable field="dniCuil" current={sortField} dir={sortDir} onSort={handleSort}>DNI / CUIL</ColumnaOrdenable>
              <th scope="col">Contacto</th>
              <ColumnaOrdenable field="productor" current={sortField} dir={sortDir} onSort={handleSort}>Productor</ColumnaOrdenable>
              <th scope="col">Cuotas pagas</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={5}>Cargando…</td></tr>}
            {!isLoading && rows.length === 0 && (
              <tr><td colSpan={5}>{search || productorFilter ? 'Ningún asegurado coincide con la búsqueda.' : 'No hay asegurados registrados.'}</td></tr>
            )}
            {rows.map((a) => (
              <tr key={a.id} className={cls.trHover} onClick={() => navigate(`/asegurados/${a.id}`)}>
                <td><Link to={`/asegurados/${a.id}`}>{a.nombre}</Link></td>
                <td>{a.dniCuil}</td>
                <td>
                  {a.email && <span className="block [overflow-wrap:anywhere]">{a.email}</span>}
                  {a.telefono && <span className="block text-mut">{a.telefono}</span>}
                  {!a.email && !a.telefono && '—'}
                </td>
                <td>{a.productor?.nombre ?? '—'}</td>
                <td data-rotulo="Cuotas pagas:"><CuotasPagas aseguradoId={a.id} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && <AseguradoForm onClose={() => setShowForm(false)} productores={productores} />}
    </div>
  );
}
