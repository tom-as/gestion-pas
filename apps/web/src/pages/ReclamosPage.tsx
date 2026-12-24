import { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '@/lib/api';
import { formatDate } from '@/lib/format';
import { EntidadDocumento, EstadoReclamo, TipoReclamo } from '@gestion-pas/types';
import { useAuth } from '@/context/AuthContext';
import { Campo, PieFormulario } from '@/components/Campo';
import { Datos, Encabezado, Filtrado, Mensaje, Volver } from '@/components/Pagina';
import { DocumentosDe, EnlaceCelda, EnlaceCompania, EnlaceProductor, FilaEnlace } from '@/components/Relacionados';
import PasosEstado from '@/components/PasosEstado';
import { etiqueta } from '@/lib/etiquetas';
import Ventana from '@/components/Ventana';
import { cn, cls, estadoReclamoBadge } from '@/lib/cn';
import { hoyISO } from '@/lib/fechas';
import { fechaNoFutura } from '@/lib/zod';
import CommentThread from '@/components/CommentThread';

/* ── Tipos ──────────────────────────────────────────────── */
interface Ref { id: string; nombre: string }
interface Reclamo {
  id: string; tipo: TipoReclamo; estado: EstadoReclamo;
  descripcion: string | null; fechaApertura: string;
  asegurado: Ref; productor: Ref; compania: Ref | null;
}

const TIPO_LABEL: Record<TipoReclamo, string> = {
  [TipoReclamo.FACTURACION]: 'Facturación',
  [TipoReclamo.COBERTURA]: 'Cobertura',
  [TipoReclamo.ADMINISTRATIVO]: 'Administrativo',
  [TipoReclamo.OTRO]: 'Otro',
};
/* ── Schema ──────────────────────────────────────────────── */
const schema = z.object({
  tipo: z.nativeEnum(TipoReclamo),
  descripcion: z.string().optional(),
  fechaApertura: fechaNoFutura(z.string().min(1, 'Requerido')),
  aseguradoId: z.string().uuid('Requerido'),
  productorId: z.string().uuid('Requerido'),
  companiaId: z.string().uuid().optional().or(z.literal('')),
});
type FormValues = z.infer<typeof schema>;

/* ══════════════════════════════════════════════════════════
   FORMULARIO ALTA
══════════════════════════════════════════════════════════ */
function ReclamoForm({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const aseguradoId = user?.aseguradoId ?? null;
  // Un productor registra reclamos solo en su propia cartera
  const fixedProductorId = user?.productorId ?? null;
  const [serverError, setServerError] = useState<string | null>(null);

  const { data: propioAsegurado } = useQuery<Ref & { productor?: Ref }>({
    queryKey: ['asegurado-propio', aseguradoId],
    queryFn: () => api.get(`/asegurados/${aseguradoId}`).then((r) => r.data),
    enabled: !!aseguradoId,
  });

  const { data: asegurados = [] } = useQuery<Ref[]>({
    queryKey: ['asegurados'],
    queryFn: () => api.get('/asegurados').then((r) => r.data),
    enabled: !aseguradoId,
  });
  const { data: productores = [] } = useQuery<Ref[]>({
    queryKey: ['productores'],
    queryFn: () => api.get('/productores').then((r) => r.data),
    enabled: !aseguradoId && !fixedProductorId,
  });
  const { data: companias = [] } = useQuery<Ref[]>({
    queryKey: ['companias'],
    queryFn: () => api.get('/companias').then((r) => r.data),
  });

  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } =
    useForm<FormValues>({
      resolver: zodResolver(schema),
      defaultValues: {
        tipo: TipoReclamo.COBERTURA,
        fechaApertura: new Date().toLocaleDateString('sv-SE'),
        aseguradoId: aseguradoId ?? '',
        productorId: fixedProductorId ?? '',
      },
    });

  // El productor se carga de forma asíncrona; actualizamos el campo cuando llega
  useEffect(() => {
    if (propioAsegurado?.productor?.id) {
      setValue('productorId', propioAsegurado.productor.id);
    }
  }, [propioAsegurado, setValue]);

  const mutation = useMutation({
    mutationFn: (data: FormValues) =>
      api.post('/reclamos', { ...data, companiaId: data.companiaId || undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['reclamos'] }); onClose(); },
    onError: (err: unknown) => {
      setServerError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Error.',
      );
    },
  });

  return (
    <Ventana titulo="Nuevo reclamo" onClose={onClose}>
          <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo label="Tipo *">
                <select className={cls.select} {...register('tipo')}>
                  {Object.entries(TIPO_LABEL).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </Campo>
              <Campo label="Fecha apertura *" error={errors.fechaApertura?.message}>
                <input type="date" max={hoyISO()} className={cls.input} {...register('fechaApertura')} />
              </Campo>
              <Campo label="Descripción" full>
                <textarea className={cls.textarea} rows={3}
                  placeholder="Detallá el motivo del reclamo..."
                  {...register('descripcion')} />
              </Campo>
              {aseguradoId ? (
                <>
                  <input type="hidden" {...register('aseguradoId')} />
                  <Campo label="Asegurado">
                    <input className={cls.input} readOnly value={propioAsegurado?.nombre ?? 'Cargando…'} />
                  </Campo>
                  <input type="hidden" {...register('productorId')} />
                  <Campo label="Productor">
                    <input className={cls.input} readOnly value={propioAsegurado?.productor?.nombre ?? 'Cargando…'} />
                  </Campo>
                </>
              ) : (
                <>
                  <Campo label="Asegurado *" error={errors.aseguradoId?.message}>
                    <select className={cn(cls.select, errors.aseguradoId && cls.inputError)} {...register('aseguradoId')}>
                      <option value="">Seleccionar...</option>
                      {asegurados.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                    </select>
                  </Campo>
                  {fixedProductorId ? (
                    <>
                      <input type="hidden" {...register('productorId')} />
                      <Campo label="Productor">
                        <input className={cls.input} readOnly value={user?.nombre ?? ''} />
                      </Campo>
                    </>
                  ) : (
                    <Campo label="Productor *" error={errors.productorId?.message}>
                      <select className={cn(cls.select, errors.productorId && cls.inputError)} {...register('productorId')}>
                        <option value="">Seleccionar...</option>
                        {productores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                      </select>
                    </Campo>
                  )}
                </>
              )}
              <Campo label="Compañía (opcional)" full>
                <select className={cls.select} {...register('companiaId')}>
                  <option value="">Sin compañía</option>
                  {companias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </Campo>
            </div>
            <PieFormulario onClose={onClose} guardando={isSubmitting} error={serverError} />
          </form>
    </Ventana>
  );
}

/* ══════════════════════════════════════════════════════════
   DETALLE RECLAMO
══════════════════════════════════════════════════════════ */
function ReclamoDetalle({ id }: { id: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isAsegurado = user?.perfil === 'asegurado';

  const { data: reclamo, isLoading } = useQuery<Reclamo>({
    queryKey: ['reclamo', id],
    queryFn: () => api.get(`/reclamos/${id}`).then((r) => r.data),
  });

  const patchEstado = useMutation({
    mutationFn: (estado: EstadoReclamo) => api.patch(`/reclamos/${id}/estado`, { estado }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reclamo', id] }),
  });

  if (isLoading) return <Mensaje>Cargando…</Mensaje>;
  if (!reclamo) return <><Volver to="/reclamos">Reclamos</Volver><Mensaje>Reclamo no encontrado.</Mensaje></>;

  return (
    <div>
      <Volver to="/reclamos">Reclamos</Volver>
      <div className="flex flex-wrap gap-x-14 gap-y-8 pb-10">
        <section className="min-w-0 flex-[999_1_520px]">
          <h1 className="titulo">{etiqueta(reclamo.tipo)}</h1>
          <p className="mb-8 mt-3 text-lg">Reclamo de {reclamo.asegurado.nombre}, abierto el {formatDate(reclamo.fechaApertura)}</p>
          <h2 className="subtitulo mb-2">Descripción</h2>
          <p className="max-w-[65ch] whitespace-pre-line text-lg">{reclamo.descripcion || 'Sin descripción.'}</p>
        </section>

        <aside className="panel flex min-w-0 flex-[1_1_350px] flex-col gap-7 self-start p-6 sm:p-[30px]">
          <PasosEstado estado={reclamo.estado} detalle />
          <Datos items={[
            ['Asegurado', <Link key="a" to={`/asegurados/${reclamo.asegurado.id}`} className="enlace">{reclamo.asegurado.nombre}</Link>],
            ['Productor', <EnlaceProductor key="p" productor={reclamo.productor} />],
            ['Compañía', <EnlaceCompania key="c" compania={reclamo.compania} />],
          ]} />
          {/* Gestión: organizador y productor */}
          {!isAsegurado && reclamo.estado === EstadoReclamo.ABIERTO && (
            <button type="button" disabled={patchEstado.isPending} className={cn(cls.btn, cls.btnMd, cls.btnPrimary)}
              onClick={() => patchEstado.mutate(EstadoReclamo.EN_GESTION)}>
              Tomar en gestión
            </button>
          )}
          {!isAsegurado && reclamo.estado === EstadoReclamo.EN_GESTION && (
            <button type="button" disabled={patchEstado.isPending} className={cn(cls.btn, cls.btnMd, cls.btnPrimary)}
              onClick={() => patchEstado.mutate(EstadoReclamo.RESUELTO)}>
              Marcar como resuelto
            </button>
          )}
          {patchEstado.isError && <p role="alert" className={cls.error}>No se pudo cambiar el estado. Intentá de nuevo.</p>}
        </aside>
      </div>

      <div className="pb-10"><DocumentosDe entidad={EntidadDocumento.RECLAMO} id={id} /></div>

      {/* Hilo de comentarios */}
      <CommentThread
        entidad="reclamos"
        entidadId={id}
      />
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   LISTADO
══════════════════════════════════════════════════════════ */
function ReclamosListado() {
  const [showForm, setShowForm] = useState(false);
  const [searchParams] = useSearchParams();
  const filtroAseguradoId = searchParams.get('asegurado');

  const { data: reclamos = [], isLoading } = useQuery<Reclamo[]>({
    queryKey: ['reclamos'],
    queryFn: () => api.get('/reclamos').then((r) => r.data),
  });

  const rows = filtroAseguradoId
    ? reclamos.filter((r) => r.asegurado.id === filtroAseguradoId)
    : reclamos;

  return (
    <div>
      <Encabezado titulo="Reclamos" bajada={filtroAseguradoId && (
        <Filtrado por={reclamos.find((r) => r.asegurado.id === filtroAseguradoId)?.asegurado.nombre ?? 'este asegurado'} to="/reclamos" />
      )}>
        <button type="button" className={cn(cls.btn, cls.btnMd, cls.btnPrimary)} onClick={() => setShowForm(true)}>Nuevo reclamo</button>
      </Encabezado>

      <div className="surface">
        <table className={cls.table}>
          <thead>
            <tr>
              <th>Tipo</th>
              <th>Asegurado</th>
              <th>Compañía</th>
              <th>Apertura</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={5}>Cargando…</td></tr>}
            {!isLoading && rows.length === 0 && (
              <tr><td colSpan={5}>{filtroAseguradoId ? 'Este asegurado no tiene reclamos registrados.' : 'Sin reclamos registrados.'}</td></tr>
            )}
            {rows.map((r) => (
              <FilaEnlace key={r.id} to={`/reclamos/${r.id}`}>
                <td><Link to={`/reclamos/${r.id}`}>{etiqueta(r.tipo)}</Link></td>
                <td><EnlaceCelda to={`/asegurados/${r.asegurado.id}`}>{r.asegurado.nombre}</EnlaceCelda></td>
                <td>{r.compania?.nombre ?? '—'}</td>
                <td>{formatDate(r.fechaApertura)}</td>
                <td><span className={cn(cls.badge, estadoReclamoBadge[r.estado])}>{etiqueta(r.estado)}</span></td>
              </FilaEnlace>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && <ReclamoForm onClose={() => setShowForm(false)} />}
    </div>
  );
}

export default function ReclamosPage() {
  const { id } = useParams<{ id?: string }>();
  return id ? <ReclamoDetalle id={id} /> : <ReclamosListado />;
}
