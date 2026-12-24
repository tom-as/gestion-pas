import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import api from '@/lib/api';
import { numeroOpcional, numeroRequerido } from '@/lib/zod';
import { formatDate, formatImporte } from '@/lib/format';
import { EntidadDocumento, EstadoCuota, EstadoPoliza } from '@gestion-pas/types';
import { Campo, PieFormulario } from '@/components/Campo';
import { Datos, Encabezado, Filtrado, Mensaje, Volver } from '@/components/Pagina';
import { DocumentosDe, EnlaceBien, EnlaceCelda, EnlaceCompania, EnlaceProductor, FilaEnlace, SiniestrosDelBien } from '@/components/Relacionados';
import { descripcionBien, etiqueta, nombreBien } from '@/lib/etiquetas';
import { diasHasta, hoyISO, partesFecha } from '@/lib/fechas';
import Ventana from '@/components/Ventana';
import { errorPdf, subirPdfEndoso } from '@/lib/documentos';
import { cn, cls, estadoPolicaBadge } from '@/lib/cn';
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
interface Endoso { id: string; numeroEndoso: string; tipoModificacion: string; fechaEmision: string; importeActualizado: number | null; sumaAseguradaActualizada: number | null }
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

const renovarSchema = endosoSchema.omit({ tipoModificacion: true }).extend({ vigenciaFin: z.string().min(1, 'Requerido') });
type RenovarValues = z.infer<typeof renovarSchema>;

/* ── Schema cuota ────────────────────────────────────────── */
const cuotaSchema = z.object({
  numeroCuota: numeroRequerido(1, 999),
  importe: numeroRequerido(),
  fechaVencimiento: z.string().min(1, 'Requerido'),
});
type CuotaValues = z.infer<typeof cuotaSchema>;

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
      setServerError(msg ?? 'Ocurrió un error.');
    },
  });

  return (
    <Ventana titulo="Nueva póliza" onClose={onClose} ancha>
          <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo label="Número de póliza *" error={errors.numeroPoliza?.message} full>
                <input className={cn(cls.input, errors.numeroPoliza && cls.inputError)} maxLength={100} {...register('numeroPoliza')} />
              </Campo>

              <Campo label="Vigencia inicio *" error={errors.vigenciaInicio?.message}>
                <input type="date" className={cls.input} {...register('vigenciaInicio')} />
              </Campo>
              <Campo label="Vigencia fin *" error={errors.vigenciaFin?.message}>
                <input type="date" className={cls.input} {...register('vigenciaFin')} />
              </Campo>

              <Campo label="Importe cuota *" error={errors.importeCuotaVigente?.message}>
                <input type="number" className={cn(cls.input, errors.importeCuotaVigente && cls.inputError)} {...register('importeCuotaVigente')} />
              </Campo>
              <Campo label="Modalidad de pago">
                <input className={cls.input} placeholder="débito automático, efectivo..." maxLength={100} {...register('modalidadPago')} />
              </Campo>

              <Campo label="Periodicidad de refacturación">
                <select className={cls.select} {...register('periodicidadRefacturacion')}>
                  <option value="">Sin periodicidad</option>
                  <option value="mensual">Mensual</option>
                  <option value="trimestral">Trimestral</option>
                  <option value="semestral">Semestral</option>
                  <option value="anual">Anual</option>
                </select>
              </Campo>

              <Campo label="Asegurado *" error={errors.aseguradoId?.message} full>
                <select className={cn(cls.select, errors.aseguradoId && cls.inputError)} {...register('aseguradoId')}>
                  <option value="">Seleccionar…</option>
                  {asegurados.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                </select>
              </Campo>

              <Campo label="Bien asegurado *" error={errors.bienId?.message}>
                <select
                  className={cn(cls.select, errors.bienId && cls.inputError)}
                  {...register('bienId')}
                  disabled={!aseguradoSeleccionado}
                >
                  <option value="">{aseguradoSeleccionado ? 'Seleccionar…' : 'Seleccioná un asegurado primero'}</option>
                  {bienes.map((b) => (
                    <option key={b.id} value={b.id}>
                      {descripcionBien(b)}
                    </option>
                  ))}
                </select>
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

              <Campo label="Compañía aseguradora *" error={errors.companiaId?.message} full>
                <select className={cn(cls.select, errors.companiaId && cls.inputError)} {...register('companiaId')}>
                  <option value="">Seleccionar…</option>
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
   FORMULARIO ENDOSO
══════════════════════════════════════════════════════════ */
function EndosoForm({ polizaId, onClose, onSinPdf }: {
  polizaId: string; onClose: () => void;
  /** El endoso se registró pero su PDF no se pudo subir */
  onSinPdf: (endoso: Endoso) => void;
}) {
  const qc = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const [pdf, setPdf] = useState<File | null>(null);
  const problemaPdf = pdf && errorPdf(pdf);
  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<EndosoValues>({ resolver: zodResolver(endosoSchema) });

  const mutation = useMutation({
    mutationFn: async (data: EndosoValues) => {
      const { data: endoso } = await api.post<Endoso>(`/polizas/${polizaId}/endosos`, data);
      const subido = !pdf || await subirPdfEndoso(endoso.id, pdf).then(() => true, () => false);
      return { endoso, subido };
    },
    onSuccess: ({ endoso, subido }) => {
      qc.invalidateQueries({ queryKey: ['endosos', polizaId] });
      // El endoso puede haber cambiado la cuota vigente de la póliza
      qc.invalidateQueries({ queryKey: ['poliza', polizaId] });
      qc.invalidateQueries({ queryKey: ['polizas'] });
      onClose();
      if (!subido) onSinPdf(endoso);
    },
    onError: (err: unknown) => {
      setServerError((err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Error.');
    },
  });

  return (
    <Ventana titulo="Registrar endoso" onClose={onClose}>
          <form onSubmit={handleSubmit((v) => { if (!problemaPdf) mutation.mutate(v); })} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo label="Número de endoso *" error={errors.numeroEndoso?.message}>
                <input className={cn(cls.input, errors.numeroEndoso && cls.inputError)} maxLength={100} {...register('numeroEndoso')} />
              </Campo>
              <Campo label="Fecha de emisión *" error={errors.fechaEmision?.message}>
                <input type="date" className={cls.input} {...register('fechaEmision')} />
              </Campo>
              <Campo label="Tipo de modificación *" error={errors.tipoModificacion?.message} full>
                <input className={cn(cls.input, errors.tipoModificacion && cls.inputError)} maxLength={200} {...register('tipoModificacion')} />
              </Campo>
              <Campo label="Nuevo importe de cuota" error={errors.importeActualizado?.message}>
                <input type="number" className={cls.input} {...register('importeActualizado')} />
              </Campo>
              <Campo label="Nueva suma asegurada" error={errors.sumaAseguradaActualizada?.message}>
                <input type="number" className={cls.input} {...register('sumaAseguradaActualizada')} />
              </Campo>
              <Campo label="PDF del endoso" error={problemaPdf ?? undefined} full>
                <input type="file" accept="application/pdf" className={cn(cls.input, problemaPdf && cls.inputError)} onChange={(e) => setPdf(e.target.files?.[0] ?? null)} />
              </Campo>
            </div>
            <PieFormulario onClose={onClose} guardando={isSubmitting || mutation.isPending} error={serverError} />
          </form>
    </Ventana>
  );
}

/* ══════════════════════════════════════════════════════════
   FORMULARIO RENOVACION
══════════════════════════════════════════════════════════ */
/** Un año más que el fin actual, o los que hagan falta para que no quede vencida */
function finPropuesto(fin: string): string {
  const [anio, mes, dia] = fin.slice(0, 10).split('-').map(Number);
  let propuesto = '';
  for (let n = 1; !propuesto || diasHasta(propuesto) <= 0; n++) {
    propuesto = new Date(Date.UTC(anio + n, mes - 1, dia)).toISOString().slice(0, 10);
  }
  return propuesto;
}

function RenovarForm({ poliza, onClose }: { poliza: Poliza; onClose: () => void }) {
  const qc = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors } } = useForm<RenovarValues>({
    resolver: zodResolver(renovarSchema.refine((d) => !d.vigenciaFin || d.vigenciaFin > poliza.vigenciaFin.slice(0, 10), {
      path: ['vigenciaFin'], message: `Debe ser posterior al ${formatDate(poliza.vigenciaFin)}`,
    })),
    defaultValues: { vigenciaFin: finPropuesto(poliza.vigenciaFin), fechaEmision: hoyISO() },
  });

  const mutation = useMutation({
    mutationFn: (data: RenovarValues) => api.post(`/polizas/${poliza.id}/renovar`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['poliza', poliza.id] });
      qc.invalidateQueries({ queryKey: ['endosos', poliza.id] });
      qc.invalidateQueries({ queryKey: ['polizas'] });
      onClose();
    },
    onError: (err: unknown) => {
      setServerError((err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'No se pudo renovar la póliza.');
    },
  });

  return (
    <Ventana titulo="Renovar póliza" onClose={onClose}>
      <p className="mb-5">La vigencia {diasHasta(poliza.vigenciaFin) < 0 ? 'terminó' : 'termina'} el <strong>{formatDate(poliza.vigenciaFin)}</strong>. La renovación la continúa desde ese día y queda registrada como endoso.</p>
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo label="Nuevo fin de vigencia *" error={errors.vigenciaFin?.message}>
            <input type="date" className={cn(cls.input, errors.vigenciaFin && cls.inputError)} {...register('vigenciaFin')} />
          </Campo>
          <Campo label="Fecha de emisión *" error={errors.fechaEmision?.message}>
            <input type="date" className={cn(cls.input, errors.fechaEmision && cls.inputError)} {...register('fechaEmision')} />
          </Campo>
          <Campo label="Número de endoso *" error={errors.numeroEndoso?.message} full>
            <input className={cn(cls.input, errors.numeroEndoso && cls.inputError)} maxLength={100} {...register('numeroEndoso')} />
          </Campo>
          <Campo label="Nuevo importe de cuota" error={errors.importeActualizado?.message}>
            <input type="number" placeholder={String(Number(poliza.importeCuotaVigente))} className={cls.input} {...register('importeActualizado')} />
          </Campo>
          <Campo label="Nueva suma asegurada" error={errors.sumaAseguradaActualizada?.message}>
            <input type="number" className={cls.input} {...register('sumaAseguradaActualizada')} />
          </Campo>
        </div>
        <PieFormulario onClose={onClose} guardando={mutation.isPending} error={serverError} texto="Renovar" />
      </form>
    </Ventana>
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
    <Ventana titulo="Nueva cuota" onClose={onClose}>
          <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
            <div className="flex flex-col gap-4">
              <Campo label="Número de cuota *" error={errors.numeroCuota?.message}>
                <input type="number" className={cn(cls.input, errors.numeroCuota && cls.inputError)} {...register('numeroCuota')} />
              </Campo>
              <Campo label="Importe *" error={errors.importe?.message}>
                <input type="number" className={cn(cls.input, errors.importe && cls.inputError)} {...register('importe')} />
              </Campo>
              <Campo label="Fecha de vencimiento *" error={errors.fechaVencimiento?.message}>
                <input type="date" className={cls.input} {...register('fechaVencimiento')} />
              </Campo>
            </div>
            <PieFormulario onClose={onClose} guardando={isSubmitting} error={serverError} />
          </form>
    </Ventana>
  );
}

/* ══════════════════════════════════════════════════════════
   VISTA DETALLE DE POLIZA
══════════════════════════════════════════════════════════ */
function PolizaDetalle({ id }: { id: string }) {
  const [showEndoso, setShowEndoso] = useState(false);
  const [showCuota, setShowCuota] = useState(false);
  const [showRenovar, setShowRenovar] = useState(false);
  const [endosoAbierto, setEndosoAbierto] = useState<Endoso | null>(null);
  const [sinPdf, setSinPdf] = useState(false);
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

  if (isLoading) return <Mensaje>Cargando…</Mensaje>;
  if (!poliza) return <><Volver to="/polizas">Pólizas</Volver><Mensaje>Póliza no encontrada.</Mensaje></>;

  const activa = poliza.estado === EstadoPoliza.ACTIVA;
  const faltan = diasHasta(poliza.vigenciaFin);
  const renovable = canManage && poliza.estado !== EstadoPoliza.ANULADA && faltan <= 30;
  const ordenCuotas = [...cuotas].sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento));
  const ordenEndosos = [...endosos].sort((a, b) => b.fechaEmision.localeCompare(a.fechaEmision));
  const datosSiniestro = new URLSearchParams({ asegurado: poliza.asegurado.id, bien: poliza.bien.id, compania: poliza.compania.id });

  return (
    <div>
      <Volver to="/polizas">Pólizas</Volver>

      <div className="flex flex-wrap gap-x-14 gap-y-9 pb-10">
        <section className="min-w-0 flex-[999_1_560px]">
          <h1 className="titulo">{poliza.numeroPoliza}</h1>
          <p className="mb-9 mt-3 text-lg"><EnlaceBien bien={poliza.bien} /></p>
          <Vigencia inicio={poliza.vigenciaInicio} fin={poliza.vigenciaFin} />
          <Datos className="mt-9" items={[
            ['Asegurado', <Link key="a" to={`/asegurados/${poliza.asegurado.id}`} className="enlace">{poliza.asegurado.nombre}</Link>],
            ['Productor', <EnlaceProductor key="p" productor={poliza.productor} />],
            ['Compañía', <EnlaceCompania key="c" compania={poliza.compania} />],
            ['Modalidad de pago', etiqueta(poliza.modalidadPago)],
            ['Refacturación', etiqueta(poliza.periodicidadRefacturacion)],
          ]} />
        </section>

        <aside className="panel flex min-w-0 flex-[1_1_330px] flex-col justify-between gap-9 self-start p-6 sm:p-[30px] lg:min-h-[340px]">
          <div>
            <p className="flex justify-between gap-4">
              <span className="text-mut">Cuota vigente</span>
              <span className={cn(cls.badge, estadoPolicaBadge[poliza.estado])}>{etiqueta(poliza.estado)}</span>
            </p>
            <p className="cifra">{formatImporte(poliza.importeCuotaVigente)}</p>
          </div>
          <div className="flex flex-col gap-2.5">
            {renovable && (
              <button type="button" className={cn(cls.btn, cls.btnMd, cls.btnPrimary)} onClick={() => setShowRenovar(true)}>Renovar póliza</button>
            )}
            {canManage && (
              <button type="button" className={cn(cls.btn, cls.btnMd, renovable ? cls.btnSecond : cls.btnPrimary)} onClick={() => setShowEndoso(true)}>Agregar endoso</button>
            )}
            <Link to={`/siniestros/nuevo?${datosSiniestro}`} className={cn(cls.btn, cls.btnMd, canManage ? cls.btnSecond : cls.btnPrimary, 'hover:bg-suave')}>Nuevo siniestro</Link>
            {canManage && poliza.estado !== EstadoPoliza.ANULADA && faltan >= 0 && (
              <button type="button" disabled={patchEstado.isPending} className="enlace min-h-11"
                onClick={() => patchEstado.mutate(activa ? EstadoPoliza.SUSPENDIDA : EstadoPoliza.ACTIVA)}>
                {activa ? 'Suspender póliza' : 'Reactivar póliza'}
              </button>
            )}
            {patchEstado.isError && <p role="alert" className={cls.error}>No se pudo cambiar el estado de la póliza.</p>}
          </div>
        </aside>
      </div>

      <div className="banda banda-final">
        <div className="flex flex-wrap gap-x-16 gap-y-11">
          <section className="min-w-0 flex-[3_1_460px]">
            <div className="mb-3 flex min-h-11 items-center justify-between gap-4">
              <h2 className="subtitulo">Cuotas</h2>
              {canManage && <button type="button" className="enlace min-h-11" onClick={() => setShowCuota(true)}>Agregar cuota</button>}
            </div>
            {cuotas.length === 0 && <p className="border-t border-linea py-4 text-mut">Sin cuotas registradas.</p>}
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
              {ordenCuotas.map((c) => <CuotaCelda key={c.id} cuota={c} onPagar={canManage ? () => patchCuota.mutate({ cuotaId: c.id, estado: EstadoCuota.PAGADA }) : undefined} />)}
            </ul>
            {patchCuota.isError && <p role="alert" className={cn(cls.error, 'mt-3')}>No se pudo marcar la cuota como pagada.</p>}
          </section>

          <section className="min-w-0 flex-[2_1_320px]">
            <h2 className="subtitulo mb-3 flex min-h-11 items-center">Endosos</h2>
            {endosos.length === 0 && <p className="border-t border-linea py-4 text-mut">Sin endosos registrados.</p>}
            <ul>
              {ordenEndosos.map((e) => (
                <li key={e.id} className="border-t border-linea">
                  <button type="button" onClick={() => setEndosoAbierto(e)} className="group flex w-full items-baseline justify-between gap-4 py-3.5 text-left">
                  <span className="min-w-0"><strong className="block group-hover:underline">{etiqueta(e.tipoModificacion)}</strong><span className="text-mut [overflow-wrap:anywhere]">{e.numeroEndoso}</span></span>
                  <span className="text-right"><strong className="block">{e.importeActualizado ? formatImporte(e.importeActualizado) : 'Sin cambio'}</strong><span className="text-mut">{formatDate(e.fechaEmision)}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div className="mt-12 flex flex-wrap gap-x-16 gap-y-11">
          <SiniestrosDelBien bienId={poliza.bien.id} poliza={poliza} />
          <DocumentosDe entidad={EntidadDocumento.POLIZA} id={poliza.id} />
        </div>
      </div>

      {endosoAbierto && <EndosoDetalle endoso={endosoAbierto} poliza={poliza} sinPdf={sinPdf} onClose={() => { setEndosoAbierto(null); setSinPdf(false); }} />}
      {showEndoso && <EndosoForm polizaId={id} onClose={() => setShowEndoso(false)} onSinPdf={(e) => { setEndosoAbierto(e); setSinPdf(true); }} />}
      {showRenovar && <RenovarForm poliza={poliza} onClose={() => setShowRenovar(false)} />}
      {showCuota && <CuotaForm polizaId={id} onClose={() => setShowCuota(false)} />}
    </div>
  );
}

/* ── Detalle de un endoso ────────────────────────────────── */
function EndosoDetalle({ endoso, poliza, sinPdf, onClose }: { endoso: Endoso; poliza: Poliza; sinPdf: boolean; onClose: () => void }) {
  const { isAsegurado } = useAuth();
  return (
    <Ventana titulo={etiqueta(endoso.tipoModificacion)} onClose={onClose}>
      <Datos items={[
        ['Número de endoso', endoso.numeroEndoso],
        ['Fecha de emisión', formatDate(endoso.fechaEmision)],
        ['Póliza', poliza.numeroPoliza],
        ['Bien', <EnlaceBien key="b" bien={poliza.bien} />],
        ['Nueva cuota', endoso.importeActualizado !== null ? formatImporte(endoso.importeActualizado) : 'Sin cambio'],
        ['Nueva suma asegurada', endoso.sumaAseguradaActualizada !== null ? formatImporte(endoso.sumaAseguradaActualizada) : 'Sin cambio'],
      ]} />
      <div className="mt-8"><DocumentosDe entidad={EntidadDocumento.ENDOSO} id={endoso.id} /></div>
      {!isAsegurado && <AdjuntarPdf endosoId={endoso.id} avisoInicial={sinPdf ? 'El endoso quedó registrado, pero no se pudo subir el PDF. Volvé a adjuntarlo.' : null} />}
    </Ventana>
  );
}

function AdjuntarPdf({ endosoId, avisoInicial }: { endosoId: string; avisoInicial: string | null }) {
  const qc = useQueryClient();
  const [error, setError] = useState(avisoInicial);
  const subir = useMutation({
    mutationFn: (pdf: File) => subirPdfEndoso(endosoId, pdf),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['documentos', EntidadDocumento.ENDOSO, endosoId] }),
    onError: (err: unknown) => {
      setError((err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'No se pudo subir el PDF.');
    },
  });
  const elegir = (pdf?: File) => {
    if (!pdf) return;
    const problema = errorPdf(pdf);
    setError(problema);
    if (!problema) subir.mutate(pdf);
  };
  return (
    <div className="border-t border-linea pt-5">
      {error && <p role="alert" className={cn(cls.aviso, 'mb-4')}>{error}</p>}
      <label className={cn(cls.btn, cls.btnMd, cls.btnSecond, 'w-full cursor-pointer hover:bg-suave has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-senal sm:w-auto', subir.isPending && 'pointer-events-none opacity-45')}>
        {subir.isPending ? 'Subiendo…' : 'Adjuntar PDF'}
        <input type="file" accept="application/pdf" className="sr-only" disabled={subir.isPending} onChange={(e) => { elegir(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
    </div>
  );
}

/* ── Línea de vigencia con el día de hoy ─────────────────── */
function Vigencia({ inicio, fin }: { inicio: string; fin: string }) {
  const faltan = diasHasta(fin);
  const transcurridos = -diasHasta(inicio);
  const avance = Math.min(100, Math.max(0, (transcurridos / (transcurridos + faltan)) * 100));
  const enCurso = faltan >= 0 && transcurridos >= 0;

  let titulo = faltan === 0 ? 'La vigencia termina hoy' : faltan === 1 ? 'Falta 1 día de vigencia' : `Faltan ${faltan} días de vigencia`;
  if (faltan < 0) titulo = 'Vigencia terminada';
  else if (transcurridos < 0) titulo = `La vigencia empieza en ${-transcurridos} ${transcurridos === -1 ? 'día' : 'días'}`;

  return (
    <div>
      <p className={cn('text-[clamp(22px,2.6vw,32px)] font-black leading-tight', enCurso && faltan > 30 ? 'text-ink' : faltan <= 30 && 'text-alerta')}>{titulo}</p>
      <div aria-hidden="true" className="relative mt-3 pt-8">
        {enCurso && <span className="absolute top-0 -translate-x-1/2" style={{ left: `clamp(18px, ${avance}%, calc(100% - 18px))` }}>Hoy</span>}
        <div className="h-3 bg-[var(--barra-vacia)]"><div className="h-full bg-ink" style={{ width: `${avance}%` }} /></div>
      </div>
      <p className="mt-2 flex justify-between"><span><span className="sr-only">Desde el </span>{formatDate(inicio)}</span><span><span className="sr-only"> hasta el </span>{formatDate(fin)}</span></p>
    </div>
  );
}

/* ── Cuota: pagada en gris, rechazada o vencida en rojo ──── */
function CuotaCelda({ cuota, onPagar }: { cuota: Cuota; onPagar?: () => void }) {
  const { dia, mes, anio } = partesFecha(cuota.fechaVencimiento);
  const pendiente = cuota.estado === EstadoCuota.PENDIENTE;
  const conProblema = cuota.estado === EstadoCuota.RECHAZADA || cuota.estado === EstadoCuota.VENCIDA;
  return (
    <li className={cn('flex flex-col rounded-lg border-[1.5px] p-3.5',
      conProblema ? 'border-alerta bg-alerta text-[var(--sobre-alerta)]' : pendiente ? 'border-ink' : 'border-suave bg-suave')}>
      <span className="text-lg font-black capitalize leading-tight">{mes} {anio}</span>
      <span>{etiqueta(cuota.estado)}</span>
      <span className={cn('text-[15px]', !conProblema && 'text-mut')}>Cuota {cuota.numeroCuota}, día {dia}</span>
      <span className="font-bold">{formatImporte(cuota.importe)}</span>
      {cuota.estado !== EstadoCuota.PAGADA && onPagar && <button type="button" onClick={onPagar} className={cn('enlace mt-1 min-h-11 self-start text-[15px]', conProblema && 'hover:text-current')}>Marcar pagada</button>}
    </li>
  );
}

/* ══════════════════════════════════════════════════════════
   LISTADO DE POLIZAS
══════════════════════════════════════════════════════════ */
function PolizasListado() {
  const [showForm, setShowForm] = useState(false);
  const { isAsegurado } = useAuth();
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

  const primera = rows[0];
  const nombreFiltro = filtroAseguradoId ? primera?.asegurado.nombre ?? 'este asegurado' : primera?.compania.nombre ?? 'esta compañía';

  return (
    <div>
      <Encabezado titulo={isAsegurado ? 'Mis pólizas' : 'Pólizas'} bajada={(filtroAseguradoId || filtroCompaniaId) && <Filtrado por={nombreFiltro} to="/polizas" texto="Ver todas" />}>
        {!isAsegurado && (
          <button type="button" className={cn(cls.btn, cls.btnMd, cls.btnPrimary)} onClick={() => setShowForm(true)}>Nueva póliza</button>
        )}
      </Encabezado>

      <div className="surface">
        <table className={cls.table}>
          <thead>
            <tr>
              <th>Número</th>
              <th>Asegurado</th>
              <th>Bien</th>
              <th>Compañía</th>
              <th>Fin de vigencia</th>
              <th>Cuota vigente</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7}>Cargando…</td></tr>}
            {!isLoading && rows.length === 0 && (
              <tr><td colSpan={7}>{filtroAseguradoId ? 'Este asegurado no tiene pólizas registradas.' : 'Sin pólizas registradas.'}</td></tr>
            )}
            {rows.map((p) => (
              <FilaEnlace key={p.id} to={`/polizas/${p.id}`}>
                <td><Link to={`/polizas/${p.id}`} className="whitespace-nowrap">{p.numeroPoliza}</Link></td>
                <td><EnlaceCelda to={`/asegurados/${p.asegurado.id}`}>{p.asegurado.nombre}</EnlaceCelda></td>
                <td><EnlaceCelda to={`/bienes/${p.bien.id}`}>{nombreBien(p.bien)}</EnlaceCelda></td>
                <td>{p.compania.nombre}</td>
                <td data-rotulo="Hasta el">{formatDate(p.vigenciaFin)}</td>
                <td>{formatImporte(p.importeCuotaVigente)}</td>
                <td><span className={cn(cls.badge, estadoPolicaBadge[p.estado])}>{etiqueta(p.estado)}</span></td>
              </FilaEnlace>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && <PolizaForm onClose={() => setShowForm(false)} />}
    </div>
  );
}

export default function PolizasPage() {
  const { id } = useParams<{ id?: string }>();
  return id ? <PolizaDetalle id={id} /> : <PolizasListado />;
}
