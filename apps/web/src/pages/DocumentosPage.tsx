import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '@/lib/api';
import { formatDate } from '@/lib/format';
import { EntidadDocumento, TipoDocumento } from '@gestion-pas/types';
import { Campo, PieFormulario } from '@/components/Campo';
import { Encabezado } from '@/components/Pagina';
import { useAuth } from '@/context/AuthContext';
import { abrirDocumento, TIPO_DOCUMENTO, type Documento } from '@/lib/documentos';
import { descripcionBien, etiqueta } from '@/lib/etiquetas';
import Ventana from '@/components/Ventana';
import { cn, cls } from '@/lib/cn';

const ENTIDAD_LABEL: Record<EntidadDocumento, string> = {
  [EntidadDocumento.ASEGURADO]: 'Asegurado',
  [EntidadDocumento.BIEN]: 'Bien',
  [EntidadDocumento.POLIZA]: 'Póliza',
  [EntidadDocumento.ENDOSO]: 'Endoso',
  [EntidadDocumento.CUOTA]: 'Cuota',
  [EntidadDocumento.SINIESTRO]: 'Siniestro',
  [EntidadDocumento.RECLAMO]: 'Reclamo',
};

/* ── Schema ──────────────────────────────────────────────── */
const schema = z.object({
  tipo: z.nativeEnum(TipoDocumento),
  entidadVinculada: z.nativeEnum(EntidadDocumento),
  entidadId: z.string().uuid('Requerido'),
  archivoUrl: z.string().url('Ingresá una dirección completa, con https://'),
  tramiteContexto: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

/* ── Elección de la entidad por su nombre ───────────────── */
interface BienRef { tipo: string; marca?: string | null; modelo?: string | null; patente?: string | null }
interface Opcion { id: string; texto: string }
interface Registro {
  id: string; nombre?: string; dniCuil?: string; numeroPoliza?: string; tipo?: string;
  fechaOcurrencia?: string; fechaApertura?: string;
  asegurado?: { nombre: string }; bien?: BienRef;
  marca?: string | null; modelo?: string | null; patente?: string | null;
}

/** Cuotas y endosos se eligen dentro de su póliza */
type DePoliza = EntidadDocumento.CUOTA | EntidadDocumento.ENDOSO;
const esDePoliza = (e: EntidadDocumento): e is DePoliza => e === EntidadDocumento.CUOTA || e === EntidadDocumento.ENDOSO;

const LISTADO: Record<Exclude<EntidadDocumento, DePoliza>, { url: string; texto: (r: Registro) => string }> = {
  [EntidadDocumento.ASEGURADO]: { url: '/asegurados', texto: (r) => `${r.nombre}, ${r.dniCuil}` },
  [EntidadDocumento.BIEN]:      { url: '/bienes',     texto: (r) => `${descripcionBien(r as BienRef)}, de ${r.asegurado?.nombre ?? '—'}` },
  [EntidadDocumento.POLIZA]:    { url: '/polizas',    texto: (r) => `${r.numeroPoliza}, de ${r.asegurado?.nombre ?? '—'}` },
  [EntidadDocumento.SINIESTRO]: { url: '/siniestros', texto: (r) => `${etiqueta(r.tipo)} del ${formatDate(r.fechaOcurrencia)}, de ${r.asegurado?.nombre ?? '—'}` },
  [EntidadDocumento.RECLAMO]:   { url: '/reclamos',   texto: (r) => `${etiqueta(r.tipo)} del ${formatDate(r.fechaApertura)}, de ${r.asegurado?.nombre ?? '—'}` },
};

function useOpciones(entidad: Exclude<EntidadDocumento, DePoliza>): Opcion[] {
  const { url, texto } = LISTADO[entidad];
  const { data = [] } = useQuery<Registro[]>({ queryKey: [url.slice(1)], queryFn: () => api.get(url).then((r) => r.data) });
  return data.map((r) => ({ id: r.id, texto: texto(r) }));
}

/** Las cuotas y los endosos no tienen listado propio: primero se elige la póliza */
function SelectorEntidad({ entidad, value, onChange, error }: {
  entidad: EntidadDocumento; value: string; onChange: (id: string) => void; error?: string;
}) {
  const [polizaId, setPolizaId] = useState('');
  const opciones = useOpciones(esDePoliza(entidad) ? EntidadDocumento.POLIZA : entidad);
  const { data: cuotas = [] } = useQuery<{ id: string; numeroCuota: number; fechaVencimiento: string }[]>({
    queryKey: ['cuotas', polizaId],
    queryFn: () => api.get(`/cuotas?polizaId=${polizaId}`).then((r) => r.data),
    enabled: entidad === EntidadDocumento.CUOTA && !!polizaId,
  });
  const { data: endosos = [] } = useQuery<{ id: string; numeroEndoso: string; tipoModificacion: string }[]>({
    queryKey: ['endosos', polizaId],
    queryFn: () => api.get(`/polizas/${polizaId}/endosos`).then((r) => r.data),
    enabled: entidad === EntidadDocumento.ENDOSO && !!polizaId,
  });

  const lista = (rotulo: string, valor: string, cambiar: (v: string) => void, items: Opcion[], conError?: string, inactivo = false) => (
    <Campo label={rotulo} error={conError}>
      <select className={cn(cls.select, conError && cls.inputError)} value={valor} disabled={inactivo} onChange={(e) => cambiar(e.target.value)}>
        <option value="">Seleccionar…</option>
        {items.map((o) => <option key={o.id} value={o.id}>{o.texto}</option>)}
      </select>
    </Campo>
  );

  if (!esDePoliza(entidad)) return lista(ENTIDAD_LABEL[entidad], value, onChange, opciones, error);
  const items = entidad === EntidadDocumento.CUOTA
    ? cuotas.map((c) => ({ id: c.id, texto: `Cuota ${c.numeroCuota}, vence el ${formatDate(c.fechaVencimiento)}` }))
    : endosos.map((e) => ({ id: e.id, texto: `${e.numeroEndoso}, ${etiqueta(e.tipoModificacion)}` }));
  return (
    <>
      {lista('Póliza', polizaId, (v) => { setPolizaId(v); onChange(''); }, opciones)}
      {lista(ENTIDAD_LABEL[entidad], value, onChange, items, error, !polizaId)}
    </>
  );
}

/* ══════════════════════════════════════════════════════════
   FORMULARIO ALTA
══════════════════════════════════════════════════════════ */
function DocumentoForm({ onClose, defaultEntidad, defaultEntidadId }: {
  onClose: () => void;
  defaultEntidad?: EntidadDocumento;
  defaultEntidadId?: string;
}) {
  const qc = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } =
    useForm<FormValues>({
      resolver: zodResolver(schema),
      defaultValues: {
        tipo: TipoDocumento.POLIZA,
        entidadVinculada: defaultEntidad ?? EntidadDocumento.POLIZA,
        entidadId: defaultEntidadId ?? '',
      },
    });

  const mutation = useMutation({
    mutationFn: (data: FormValues) => api.post('/documentos', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['documentos'] });
      onClose();
    },
    onError: (err: unknown) => {
      setServerError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Error.',
      );
    },
  });

  return (
    <Ventana titulo="Agregar documento" onClose={onClose}>
          <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo label="Tipo de documento *">
                <select className={cls.select} {...register('tipo')}>
                  {Object.entries(TIPO_DOCUMENTO).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </Campo>
              <Campo label="Vinculado a *">
                <select className={cls.select} {...register('entidadVinculada', { onChange: () => setValue('entidadId', '') })}>
                  {Object.entries(ENTIDAD_LABEL).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </Campo>
              <div className="grid gap-4 sm:col-span-2">
                <SelectorEntidad key={watch('entidadVinculada')} entidad={watch('entidadVinculada')} value={watch('entidadId')} error={errors.entidadId?.message}
                  onChange={(v) => setValue('entidadId', v, { shouldValidate: !!v })} />
              </div>
              <Campo label="Enlace al archivo *" error={errors.archivoUrl?.message} full>
                <input className={cn(cls.input, errors.archivoUrl && cls.inputError)}
                  placeholder="https://"
                  maxLength={1000} {...register('archivoUrl')} />
              </Campo>
              <Campo label="Contexto del trámite" full>
                <input className={cls.input}
                  placeholder="Póliza emitida en la renovación 2026"
                  maxLength={300} {...register('tramiteContexto')} />
              </Campo>
            </div>
            <PieFormulario onClose={onClose} guardando={isSubmitting} error={serverError} />
          </form>
    </Ventana>
  );
}

/* ── Página ──────────────────────────────────────────────── */
export default function DocumentosPage() {
  const [searchParams] = useSearchParams();
  const { isAsegurado } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [entidad, setEntidad] = useState<EntidadDocumento>(EntidadDocumento.ASEGURADO);
  // Desde la ficha de un asegurado se llega con sus documentos ya elegidos
  const [entidadId, setEntidadId] = useState(searchParams.get('asegurado') ?? '');

  const { data: documentos = [], isLoading, isError } = useQuery<Documento[]>({
    queryKey: ['documentos', entidad, entidadId],
    queryFn: () => api.get(`/documentos?entidad=${entidad}&entidadId=${entidadId}`).then((r) => r.data),
    enabled: !!entidadId,
  });

  return (
    <div>
      <Encabezado titulo="Documentos">
        {!isAsegurado && (
          <button type="button" className={cn(cls.btn, cls.btnMd, cls.btnPrimary)} onClick={() => setShowForm(true)}>Agregar documento</button>
        )}
      </Encabezado>

      <div className="mb-8 grid max-w-4xl gap-4 sm:grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
        <Campo label="Documentos de">
          <select className={cls.select} value={entidad} onChange={(e) => { setEntidad(e.target.value as EntidadDocumento); setEntidadId(''); }}>
            {Object.entries(ENTIDAD_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Campo>
        <SelectorEntidad key={entidad} entidad={entidad} value={entidadId} onChange={setEntidadId} />
      </div>

      <div className="surface">
        <table className={cls.table}>
          <thead>
            <tr>
              <th>Tipo</th>
              <th>Contexto</th>
              <th>Fecha</th>
              <th><span className="sr-only">Archivo</span></th>
            </tr>
          </thead>
          <tbody>
            {!entidadId && <tr><td colSpan={4}>Elegí de quién o de qué querés ver los documentos.</td></tr>}
            {!!entidadId && isLoading && <tr><td colSpan={4}>Cargando…</td></tr>}
            {isError && <tr><td colSpan={4}>No se pudieron cargar los documentos.</td></tr>}
            {!!entidadId && !isLoading && !isError && documentos.length === 0 && <tr><td colSpan={4}>Todavía no hay documentos cargados.</td></tr>}
            {documentos.map((d) => (
              <tr key={d.id}>
                <td>{TIPO_DOCUMENTO[d.tipo]}</td>
                <td>{d.tramiteContexto ?? '—'}</td>
                <td>{formatDate(d.fechaIncorporacion)}</td>
                <td className="md:text-right"><button type="button" onClick={() => abrirDocumento(d.archivoUrl)} className="enlace min-h-11">Abrir</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && <DocumentoForm onClose={() => setShowForm(false)} defaultEntidad={entidad} defaultEntidadId={entidadId} />}
    </div>
  );
}
