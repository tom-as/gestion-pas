import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import api from '@/lib/api';
import { numeroOpcional, numeroRequerido } from '@/lib/zod';
import { formatDate, formatMoney } from '@/lib/format';
import { EstadoCuota, EstadoPoliza } from '@gestion-pas/types';
import { cn, cls, estadoPolicaBadge, estadoCuotaBadge } from '@/lib/cn';
import { motion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';

/* ── Tipos ──────────────────────────────────────────────── */
interface Ref { id: string; nombre: string }
interface Poliza {
  id: string; numeroPoliza: string; estado: EstadoPoliza;
  vigenciaInicio: string; vigenciaFin: string;
  importeCuotaVigente: number; modalidadPago: string | null;
  periodicidadRefacturacion: string | null;
  asegurado: Ref; bien: BienRef; productor: Ref; compania: Ref;
}
interface BienRef { id: string; tipo: string; patente?: string | null; marca?: string | null; modelo?: string | null }
interface Endoso { id: string; numeroEndoso: string; tipoModificacion: string; fechaEmision: string; importeActualizado: number | null }
interface Cuota { id: string; numeroCuota: number; importe: number; fechaVencimiento: string; estado: string; fechaPagoEfectivo: string | null }

/* ── Schema alta poliza ──────────────────────────────────── */
const schema = z.object({
  numeroPoliza: z.string().min(1, 'Requerido'),
  vigenciaInicio: z.string().min(1, 'Requerido'),
  vigenciaFin: z.string().min(1, 'Requerido'),
  importeCuotaVigente: numeroRequerido(),
  modalidadPago: z.string().optional(),
  periodicidadRefacturacion: z.string().optional(),
  aseguradoId: z.string().uuid('Requerido'),
  bienId: z.string().uuid('Requerido'),
  productorId: z.string().uuid('Requerido'),
  companiaId: z.string().uuid('Requerido'),
}).refine((d) => !d.vigenciaInicio || !d.vigenciaFin || d.vigenciaFin > d.vigenciaInicio, {
  path: ['vigenciaFin'],
  message: 'Debe ser posterior al inicio',
});
type FormValues = z.infer<typeof schema>;

/* ── Schema endoso ───────────────────────────────────────── */
const endosoSchema = z.object({
  numeroEndoso: z.string().min(1, 'Requerido'),
  tipoModificacion: z.string().min(1, 'Requerido'),
  fechaEmision: z.string().min(1, 'Requerido'),
  importeActualizado: numeroOpcional(),
  sumaAseguradaActualizada: numeroOpcional(),
});
type EndosoValues = z.infer<typeof endosoSchema>;

/* ── Schema cuota ────────────────────────────────────────── */
const cuotaSchema = z.object({
  numeroCuota: numeroRequerido(1),
  importe: numeroRequerido(),
  fechaVencimiento: z.string().min(1, 'Requerido'),
});
type CuotaValues = z.infer<typeof cuotaSchema>;

/* ── Shared modal helpers ───────────────────────────────── */
function Field({ label, error, children, full }: { label: string; error?: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={cn('flex flex-col gap-1', full ? 'col-span-2' : '')}>
      <label className={cls.label}>{label}</label>
      {children}
      {error && <span className="text-xs text-red-500 mt-0.5">{error}</span>}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   FORMULARIO ALTA POLIZA
══════════════════════════════════════════════════════════ */
function PolizaForm({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  // Un productor emite pólizas solo en su propia cartera
  const fixedProductorId = user?.productorId ?? null;
  const [serverError, setServerError] = useState<string | null>(null);

  const { register, handleSubmit, control, formState: { errors, isSubmitting } } =
    useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { productorId: fixedProductorId ?? '' } });

  const aseguradoSeleccionado = useWatch({ control, name: 'aseguradoId' });

  const { data: asegurados = [] } = useQuery<Ref[]>({
    queryKey: ['asegurados'], queryFn: () => api.get('/asegurados').then((r) => r.data),
  });
  const { data: productores = [] } = useQuery<Ref[]>({
    queryKey: ['productores'], queryFn: () => api.get('/productores').then((r) => r.data),
    enabled: !fixedProductorId,
  });
  const { data: companias = [] } = useQuery<Ref[]>({
    queryKey: ['companias'], queryFn: () => api.get('/companias').then((r) => r.data),
  });
  // Solo cargar bienes del asegurado seleccionado para evitar inconsistencias
  const { data: bienes = [] } = useQuery<BienRef[]>({
    queryKey: ['bienes-poliza-form', aseguradoSeleccionado],
    queryFn: () => api.get(`/bienes/asegurado/${aseguradoSeleccionado}`).then((r) => r.data),
    enabled: !!aseguradoSeleccionado,
  });

  const mutation = useMutation({
    mutationFn: (data: FormValues) => api.post('/polizas', data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['polizas'] }); onClose(); },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setServerError(msg ?? 'Ocurrio un error.');
    },
  });

  return (
    <div className={cls.overlay}>
      <div className={cn(cls.modal, cls.modalLg, '!rounded-md')}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/6">
          <span className="text-base font-semibold txt-primary">Nueva póliza</span>
          <button onClick={onClose} className="txt-faint hover:txt-primary hover:bg-black/5 dark:hover:bg-white/8 transition-colors"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
        </div>
        <div className="px-6 py-5 max-h-[80vh] overflow-y-auto">
          <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Número de póliza *" error={errors.numeroPoliza?.message} full>
                <input className={cn(cls.input, '!rounded-sm', errors.numeroPoliza ? cls.inputError : '')} {...register('numeroPoliza')} />
              </Field>

              <Field label="Vigencia inicio *" error={errors.vigenciaInicio?.message}>
                <input type="date" className={cn(cls.input, '!rounded-sm')} {...register('vigenciaInicio')} />
              </Field>
              <Field label="Vigencia fin *" error={errors.vigenciaFin?.message}>
                <input type="date" className={cn(cls.input, '!rounded-sm')} {...register('vigenciaFin')} />
              </Field>

              <Field label="Importe cuota *" error={errors.importeCuotaVigente?.message}>
                <input type="number" className={cn(cls.input, '!rounded-sm', errors.importeCuotaVigente ? cls.inputError : '')} {...register('importeCuotaVigente')} />
              </Field>
              <Field label="Modalidad de pago">
                <input className={cn(cls.input, '!rounded-sm')} placeholder="débito automático, efectivo..." {...register('modalidadPago')} />
              </Field>

              <Field label="Periodicidad de refacturación">
                <select className={cn(cls.select, '!rounded-sm')} {...register('periodicidadRefacturacion')}>
                  <option value="">Sin periodicidad</option>
                  <option value="mensual">Mensual</option>
                  <option value="trimestral">Trimestral</option>
                  <option value="semestral">Semestral</option>
                  <option value="anual">Anual</option>
                </select>
              </Field>
              <div />

              <Field label="Asegurado *" error={errors.aseguradoId?.message} full>
                <select className={cn(cls.select, '!rounded-sm', errors.aseguradoId ? cls.inputError : '')} {...register('aseguradoId')}>
                  <option value="">Seleccionar…</option>
                  {asegurados.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                </select>
              </Field>

              <Field label="Bien asegurado *" error={errors.bienId?.message}>
                <select
                  className={cn(cls.select, '!rounded-sm', errors.bienId ? cls.inputError : '')}
                  {...register('bienId')}
                  disabled={!aseguradoSeleccionado}
                >
                  <option value="">{aseguradoSeleccionado ? 'Seleccionar…' : 'Seleccioná un asegurado primero'}</option>
                  {bienes.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.tipo} {b.marca ? `- ${b.marca} ${b.modelo ?? ''}` : ''} {b.patente ? `(${b.patente})` : ''}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Productor *" error={errors.productorId?.message}>
                {fixedProductorId ? (
                  <>
                    <input type="hidden" {...register('productorId')} />
                    <input className={cn(cls.input, '!rounded-sm opacity-70 cursor-not-allowed')} readOnly value={user?.nombre ?? ''} />
                  </>
                ) : (
                  <select className={cn(cls.select, '!rounded-sm', errors.productorId ? cls.inputError : '')} {...register('productorId')}>
                    <option value="">Seleccionar…</option>
                    {productores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </select>
                )}
              </Field>

              <Field label="Compañía aseguradora *" error={errors.companiaId?.message} full>
                <select className={cn(cls.select, '!rounded-sm', errors.companiaId ? cls.inputError : '')} {...register('companiaId')}>
                  <option value="">Seleccionar…</option>
                  {companias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </Field>
            </div>

            {serverError && <p className="mt-3 text-sm text-red-400 bg-red-500/8 border border-red-500/20 rounded px-3 py-2">{serverError}</p>}
            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-white/6">
              <button type="button" className={cn(cls.btn, cls.btnMd, cls.btnSecond)} onClick={onClose}>Cancelar</button>
              <button type="submit" className={cn(cls.btn, cls.btnMd, cls.btnPrimary)} disabled={isSubmitting}>
                {isSubmitting ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   FORMULARIO ENDOSO
══════════════════════════════════════════════════════════ */
function EndosoForm({ polizaId, onClose }: { polizaId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<EndosoValues>({ resolver: zodResolver(endosoSchema) });

  const mutation = useMutation({
    mutationFn: (data: EndosoValues) => api.post(`/polizas/${polizaId}/endosos`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['endosos', polizaId] });
      // El endoso puede haber cambiado la cuota vigente de la póliza
      qc.invalidateQueries({ queryKey: ['poliza', polizaId] });
      qc.invalidateQueries({ queryKey: ['polizas'] });
      onClose();
    },
    onError: (err: unknown) => {
      setServerError((err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Error.');
    },
  });

  return (
    <div className={cls.overlay}>
      <div className={cn(cls.modal, cls.modalMd, '!rounded-md')}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/6">
          <span className="text-base font-semibold txt-primary">Registrar endoso</span>
          <button onClick={onClose} className="txt-faint hover:txt-primary hover:bg-black/5 dark:hover:bg-white/8 transition-colors"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
        </div>
        <div className="px-6 py-5">
          <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Número de endoso *" error={errors.numeroEndoso?.message}>
                <input className={cn(cls.input, '!rounded-sm', errors.numeroEndoso ? cls.inputError : '')} {...register('numeroEndoso')} />
              </Field>
              <Field label="Fecha de emisión *" error={errors.fechaEmision?.message}>
                <input type="date" className={cn(cls.input, '!rounded-sm')} {...register('fechaEmision')} />
              </Field>
              <Field label="Tipo de modificación *" error={errors.tipoModificacion?.message} full>
                <input className={cn(cls.input, '!rounded-sm', errors.tipoModificacion ? cls.inputError : '')} {...register('tipoModificacion')} />
              </Field>
              <Field label="Nuevo importe de cuota">
                <input type="number" className={cn(cls.input, '!rounded-sm')} {...register('importeActualizado')} />
              </Field>
              <Field label="Nueva suma asegurada">
                <input type="number" className={cn(cls.input, '!rounded-sm')} {...register('sumaAseguradaActualizada')} />
              </Field>
            </div>
            {serverError && <p className="mt-3 text-sm text-red-400 bg-red-500/8 border border-red-500/20 rounded px-3 py-2">{serverError}</p>}
            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-white/6">
              <button type="button" className={cn(cls.btn, cls.btnMd, cls.btnSecond)} onClick={onClose}>Cancelar</button>
              <button type="submit" className={cn(cls.btn, cls.btnMd, cls.btnPrimary)} disabled={isSubmitting}>
                {isSubmitting ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   FORMULARIO CUOTA
══════════════════════════════════════════════════════════ */
function CuotaForm({ polizaId, onClose }: { polizaId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<CuotaValues>({ resolver: zodResolver(cuotaSchema) });

  const mutation = useMutation({
    mutationFn: (data: CuotaValues) => api.post('/cuotas', { ...data, polizaId }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['cuotas', polizaId] }); onClose(); },
    onError: (err: unknown) => {
      setServerError((err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Error.');
    },
  });

  return (
    <div className={cls.overlay}>
      <div className={cn(cls.modal, cls.modalSm, '!rounded-md')}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/6">
          <span className="text-base font-semibold txt-primary">Nueva cuota</span>
          <button onClick={onClose} className="txt-faint hover:txt-primary hover:bg-black/5 dark:hover:bg-white/8 transition-colors"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
        </div>
        <div className="px-6 py-5">
          <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
            <div className="flex flex-col gap-4">
              <Field label="Número de cuota *" error={errors.numeroCuota?.message}>
                <input type="number" className={cn(cls.input, '!rounded-sm', errors.numeroCuota ? cls.inputError : '')} {...register('numeroCuota')} />
              </Field>
              <Field label="Importe *" error={errors.importe?.message}>
                <input type="number" className={cn(cls.input, '!rounded-sm', errors.importe ? cls.inputError : '')} {...register('importe')} />
              </Field>
              <Field label="Fecha de vencimiento *" error={errors.fechaVencimiento?.message}>
                <input type="date" className={cn(cls.input, '!rounded-sm')} {...register('fechaVencimiento')} />
              </Field>
            </div>
            {serverError && <p className="mt-3 text-sm text-red-400 bg-red-500/8 border border-red-500/20 rounded px-3 py-2">{serverError}</p>}
            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-white/6">
              <button type="button" className={cn(cls.btn, cls.btnMd, cls.btnSecond)} onClick={onClose}>Cancelar</button>
              <button type="submit" className={cn(cls.btn, cls.btnMd, cls.btnPrimary)} disabled={isSubmitting}>
                {isSubmitting ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ── Detail row helper ──────────────────────────────────── */
function DR({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between py-2.5 border-b border-white/5 last:border-0">
      <span className="text-xs font-semibold txt-faint uppercase tracking-wide">{label}</span>
      <span className="text-sm txt-secondary text-right">{value}</span>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   VISTA DETALLE DE POLIZA
══════════════════════════════════════════════════════════ */
function PolizaDetalle({ id }: { id: string }) {
  const [showEndoso, setShowEndoso] = useState(false);
  const [showCuota, setShowCuota] = useState(false);
  const qc = useQueryClient();
  // El asegurado consulta su póliza; la gestión es del organizador y del productor
  const { isAsegurado } = useAuth();
  const canManage = !isAsegurado;

  const { data: poliza, isLoading } = useQuery<Poliza>({
    queryKey: ['poliza', id],
    queryFn: () => api.get(`/polizas/${id}`).then((r) => r.data),
  });
  const { data: endosos = [] } = useQuery<Endoso[]>({
    queryKey: ['endosos', id],
    queryFn: () => api.get(`/polizas/${id}/endosos`).then((r) => r.data),
  });
  const { data: cuotas = [] } = useQuery<Cuota[]>({
    queryKey: ['cuotas', id],
    queryFn: () => api.get(`/cuotas?polizaId=${id}`).then((r) => r.data),
  });

  const patchEstado = useMutation({
    mutationFn: (estado: EstadoPoliza) => api.patch(`/polizas/${id}`, { estado }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['poliza', id] }),
  });

  const patchCuota = useMutation({
    mutationFn: ({ cuotaId, estado }: { cuotaId: string; estado: string }) =>
      api.patch(`/cuotas/${cuotaId}`, { estado }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cuotas', id] }),
  });

  if (isLoading) return <p className="py-10 text-center txt-tertiary text-sm">Cargando...</p>;
  if (!poliza) return <p className="py-10 text-center txt-tertiary text-sm">Póliza no encontrada.</p>;

  return (
    <div>
      <Link to="/polizas" className="inline-block mb-4 text-sm text-accent-400 hover:text-accent-300 font-medium">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="inline-block mr-1"><polyline points="15 18 9 12 15 6"/></svg>Volver a pólizas
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <h1 className={cls.pageTitle}>{poliza.numeroPoliza}</h1>
        <div className="flex items-center gap-2">
          <span className={cn(cls.badge, estadoPolicaBadge[poliza.estado])}>
            {poliza.estado}
          </span>
          {canManage && poliza.estado === EstadoPoliza.ACTIVA && (
            <button className={cn(cls.btn, cls.btnSm, cls.btnSecond)}
              onClick={() => patchEstado.mutate(EstadoPoliza.SUSPENDIDA)}>
              Suspender
            </button>
          )}
          {canManage && poliza.estado === EstadoPoliza.SUSPENDIDA && (
            <button className={cn(cls.btn, cls.btnSm, cls.btnSecond)}
              onClick={() => patchEstado.mutate(EstadoPoliza.ACTIVA)}>
              Reactivar
            </button>
          )}
        </div>
      </div>

      {/* Datos principales */}
      <div className={cn('surface rounded-sm p-6', 'mb-5')}>
        <h2 className={cn(cls.sectionTitle, 'mb-4')}>Datos de la póliza</h2>
        <div>
          <DR label="Asegurado" value={
            <Link to={`/asegurados/${poliza.asegurado.id}`} className="text-accent-400 hover:underline">
              {poliza.asegurado.nombre}
            </Link>
          } />
          <DR label="Bien asegurado" value={
            <>
              {poliza.bien.tipo}
              {poliza.bien.marca ? ` — ${poliza.bien.marca} ${poliza.bien.modelo ?? ''}` : ''}
              {poliza.bien.patente ? ` (${poliza.bien.patente})` : ''}
            </>
          } />
          <DR label="Compañía" value={poliza.compania.nombre} />
          <DR label="Productor" value={poliza.productor.nombre} />
          <DR label="Vigencia" value={`${formatDate(poliza.vigenciaInicio)} – ${formatDate(poliza.vigenciaFin)}`} />
          <DR label="Cuota vigente" value={formatMoney(poliza.importeCuotaVigente)} />
          <DR label="Modalidad de pago" value={poliza.modalidadPago ?? '—'} />
          <DR label="Periodicidad" value={poliza.periodicidadRefacturacion ?? '—'} />
        </div>
      </div>

      {/* Endosos */}
      <div className={cn('surface rounded-sm p-6', 'mb-5')}>
        <div className="flex items-center justify-between mb-4">
          <h2 className={cls.sectionTitle}>Endosos ({endosos.length})</h2>
          {canManage && (
            <button className={cn(cls.btn, cls.btnSm, cls.btnSecond)} onClick={() => setShowEndoso(true)}>
              + Agregar endoso
            </button>
          )}
        </div>
        {endosos.length === 0
          ? <p className="text-sm txt-tertiary">Sin endosos registrados.</p>
          : (
            <table className={cls.table}>
              <thead>
                <tr>
                  <th className={cls.th}>Número</th>
                  <th className={cls.th}>Tipo</th>
                  <th className={cls.th}>Fecha</th>
                  <th className={cls.th}>Nuevo importe</th>
                </tr>
              </thead>
              <tbody>
                {endosos.map((e) => (
                  <tr key={e.id}>
                    <td className={cls.td}>{e.numeroEndoso}</td>
                    <td className={cls.td}>{e.tipoModificacion}</td>
                    <td className={cls.td}>{formatDate(e.fechaEmision)}</td>
                    <td className={cls.td}>{formatMoney(e.importeActualizado)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        }
      </div>

      {/* Cuotas */}
      <div className={cn('surface rounded-sm p-6')}>
        <div className="flex items-center justify-between mb-4">
          <h2 className={cls.sectionTitle}>Cuotas ({cuotas.length})</h2>
          {canManage && (
            <button className={cn(cls.btn, cls.btnSm, cls.btnSecond)} onClick={() => setShowCuota(true)}>
              + Agregar cuota
            </button>
          )}
        </div>
        {cuotas.length === 0
          ? <p className="text-sm txt-tertiary">Sin cuotas registradas.</p>
          : (
            <table className={cls.table}>
              <thead>
                <tr>
                  <th className={cls.th}>#</th>
                  <th className={cls.th}>Importe</th>
                  <th className={cls.th}>Vencimiento</th>
                  <th className={cls.th}>Estado</th>
                  {canManage && <th className={cls.th}></th>}
                </tr>
              </thead>
              <tbody>
                {cuotas.map((c) => (
                  <tr key={c.id}>
                    <td className={cls.td}>{c.numeroCuota}</td>
                    <td className={cls.td}>{formatMoney(c.importe)}</td>
                    <td className={cls.td}>{formatDate(c.fechaVencimiento)}</td>
                    <td className={cls.td}>
                      <span className={cn(cls.badge, estadoCuotaBadge[c.estado] ?? cls.badgeGray)}>
                        {c.estado}
                      </span>
                    </td>
                    {canManage && <td className={cls.td}>
                      {c.estado === EstadoCuota.PENDIENTE && (
                        <button
                          className={cn(cls.btn, cls.btnSm, cls.btnSecond)}
                          onClick={() => patchCuota.mutate({ cuotaId: c.id, estado: EstadoCuota.PAGADA })}
                        >
                          Marcar pagada
                        </button>
                      )}
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
          )
        }
      </div>

      {showEndoso && <EndosoForm polizaId={id} onClose={() => setShowEndoso(false)} />}
      {showCuota && <CuotaForm polizaId={id} onClose={() => setShowCuota(false)} />}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   LISTADO DE POLIZAS
══════════════════════════════════════════════════════════ */
function PolizasListado() {
  const [showForm, setShowForm] = useState(false);
  const { isAsegurado } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const filtroAseguradoId = searchParams.get('asegurado');
  const filtroCompaniaId = searchParams.get('compania');

  const { data: polizas = [], isLoading } = useQuery<Poliza[]>({
    queryKey: ['polizas'],
    queryFn: () => api.get('/polizas').then((r) => r.data),
  });

  // Filtro local por asegurado (desde su panel) o por compañía (desde Compañías)
  const rows = polizas.filter((p) =>
    (!filtroAseguradoId || p.asegurado.id === filtroAseguradoId) &&
    (!filtroCompaniaId || p.compania.id === filtroCompaniaId));

  const nombreFiltro = filtroAseguradoId
    ? (polizas.find((p) => p.asegurado.id === filtroAseguradoId)?.asegurado.nombre ?? '')
    : filtroCompaniaId
      ? (polizas.find((p) => p.compania.id === filtroCompaniaId)?.compania.nombre ?? '')
      : null;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className={cls.pageTitle}>Pólizas</h1>
          {(filtroAseguradoId || filtroCompaniaId) && (
            <p className="text-sm txt-faint mt-0.5">
              Filtrando por:{' '}
              <span className="text-accent-400 font-medium">{nombreFiltro || 'sin pólizas'}</span>
              {' · '}
              <button
                onClick={() => navigate('/polizas')}
                className="text-xs txt-faint hover:txt-primary underline underline-offset-2"
              >
                Ver todas
              </button>
            </p>
          )}
        </div>
        {!isAsegurado && (
          <button className={cn(cls.btn, cls.btnMd, cls.btnPrimary)} onClick={() => setShowForm(true)}>
            + Nueva póliza
          </button>
        )}
      </div>

      <motion.div
        className="surface rounded-sm overflow-hidden"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <table className={cls.table}>
          <thead>
            <tr>
              <th className={cls.th}>Número</th>
              <th className={cls.th}>Asegurado</th>
              <th className={cls.th}>Compañía</th>
              <th className={cls.th}>Vigencia fin</th>
              <th className={cls.th}>Cuota vigente</th>
              <th className={cls.th}>Estado</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td colSpan={6} className="px-4 py-8 text-center txt-tertiary text-sm">Cargando...</td></tr>
            )}
            {!isLoading && rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-8 text-center txt-tertiary text-sm">
                {filtroAseguradoId ? 'Este asegurado no tiene pólizas registradas.' : 'Sin pólizas registradas.'}
              </td></tr>
            )}
            {rows.map((p) => (
              <tr key={p.id} className={cls.trHover} onClick={() => navigate(`/polizas/${p.id}`)}>
                <td className={cn(cls.td, 'font-medium text-accent-400')}>{p.numeroPoliza}</td>
                <td className={cls.td}>{p.asegurado.nombre}</td>
                <td className={cls.td}>{p.compania.nombre}</td>
                <td className={cls.td}>{formatDate(p.vigenciaFin)}</td>
                <td className={cls.td}>{formatMoney(p.importeCuotaVigente)}</td>
                <td className={cls.td}>
                  <span className={cn(cls.badge, estadoPolicaBadge[p.estado])}>
                    {p.estado}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </motion.div>

      {showForm && <PolizaForm onClose={() => setShowForm(false)} />}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   ROUTER INTERNO: listado o detalle
══════════════════════════════════════════════════════════ */
export default function PolizasPage() {
  const { id } = useParams<{ id?: string }>();
  return id ? <PolizaDetalle id={id} /> : <PolizasListado />;
}
