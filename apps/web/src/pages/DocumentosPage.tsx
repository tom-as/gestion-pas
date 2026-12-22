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
import { descripcionBien, etiqueta } from '@/lib/etiquetas';
import Ventana from '@/components/Ventana';
import { cn, cls } from '@/lib/cn';

/* ── Apertura de archivos ───────────────────────────────── */

/** Archivos subidos a nuestro servidor (desde la app): requieren el JWT para descargarse */
const PREFIJO_ARCHIVO_PROPIO = '/api/documentos/archivo/';

async function abrirDocumento(url: string) {
  if (!url.startsWith(PREFIJO_ARCHIVO_PROPIO)) {
    window.open(url, '_blank', 'noreferrer');
    return;
  }
  // La pestaña se abre antes de la descarga para que el navegador no la bloquee
  const pestania = window.open('', '_blank');
  try {
    const { data } = await api.get<Blob>(url.replace(/^\/api/, ''), { responseType: 'blob' });
    const objectUrl = URL.createObjectURL(data);
    if (pestania) pestania.location.href = objectUrl;
    else window.location.href = objectUrl;
  } catch {
    pestania?.close();
    alert('No se pudo abrir el archivo.');
  }
}

/* ── Tipos ──────────────────────────────────────────────── */
interface Documento {
  id: string; tipo: TipoDocumento; entidadVinculada: EntidadDocumento;
  archivoUrl: string; tramiteContexto: string | null; fechaIncorporacion: string;
}

const TIPO_LABEL: Record<TipoDocumento, string> = {
  [TipoDocumento.POLIZA]: 'Póliza',
  [TipoDocumento.COMPROBANTE_PAGO]: 'Comprobante de pago',
  [TipoDocumento.FOTOGRAFIA_DANOS]: 'Fotografía de daños',
  [TipoDocumento.DOCUMENTACION_PERSONAL]: 'Documentación personal',
  [TipoDocumento.FACTURA_ACCESORIOS]: 'Factura de accesorios',
};

const ENTIDAD_LABEL: Record<EntidadDocumento, string> = {
  [EntidadDocumento.ASEGURADO]: 'Asegurado',
  [EntidadDocumento.BIEN]: 'Bien',
  [EntidadDocumento.POLIZA]: 'Póliza',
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

const LISTADO: Record<Exclude<EntidadDocumento, EntidadDocumento.CUOTA>, { url: string; texto: (r: Registro) => string }> = {
  [EntidadDocumento.ASEGURADO]: { url: '/asegurados', texto: (r) => `${r.nombre}, ${r.dniCuil}` },
  [EntidadDocumento.BIEN]:      { url: '/bienes',     texto: (r) => `${descripcionBien(r as BienRef)}, de ${r.asegurado?.nombre ?? '—'}` },
  [EntidadDocumento.POLIZA]:    { url: '/polizas',    texto: (r) => `${r.numeroPoliza}, de ${r.asegurado?.nombre ?? '—'}` },
  [EntidadDocumento.SINIESTRO]: { url: '/siniestros', texto: (r) => `${etiqueta(r.tipo)} del ${formatDate(r.fechaOcurrencia)}, de ${r.asegurado?.nombre ?? '—'}` },
  [EntidadDocumento.RECLAMO]:   { url: '/reclamos',   texto: (r) => `${etiqueta(r.tipo)} del ${formatDate(r.fechaApertura)}, de ${r.asegurado?.nombre ?? '—'}` },
};

function useOpciones(entidad: Exclude<EntidadDocumento, EntidadDocumento.CUOTA>): Opcion[] {
  const { url, texto } = LISTADO[entidad];
  const { data = [] } = useQuery<Registro[]>({ queryKey: [url.slice(1)], queryFn: () => api.get(url).then((r) => r.data) });
  return data.map((r) => ({ id: r.id, texto: texto(r) }));
}

/** Las cuotas no tienen listado propio: primero se elige la póliza */
function SelectorEntidad({ entidad, value, onChange, error }: {
  entidad: EntidadDocumento; value: string; onChange: (id: string) => void; error?: string;
}) {
  const [polizaId, setPolizaId] = useState('');
  const esCuota = entidad === EntidadDocumento.CUOTA;
  const opciones = useOpciones(entidad === EntidadDocumento.CUOTA ? EntidadDocumento.POLIZA : entidad);
  const { data: cuotas = [] } = useQuery<{ id: string; numeroCuota: number; fechaVencimiento: string }[]>({
    queryKey: ['cuotas', polizaId],
    queryFn: () => api.get(`/cuotas?polizaId=${polizaId}`).then((r) => r.data),
    enabled: esCuota && !!polizaId,
  });

  const lista = (rotulo: string, valor: string, cambiar: (v: string) => void, items: Opcion[], conError?: string, inactivo = false) => (
    <Campo label={rotulo} error={conError}>
      <select className={cn(cls.select, conError && cls.inputError)} value={valor} disabled={inactivo} onChange={(e) => cambiar(e.target.value)}>
        <option value="">Seleccionar…</option>
        {items.map((o) => <option key={o.id} value={o.id}>{o.texto}</option>)}
      </select>
    </Campo>
  );

  if (!esCuota) return lista(ENTIDAD_LABEL[entidad], value, onChange, opciones, error);
  return (
    <>
      {lista('Póliza', polizaId, (v) => { setPolizaId(v); onChange(''); }, opciones)}
      {lista('Cuota', value, onChange, cuotas.map((c) => ({ id: c.id, texto: `Cuota ${c.numeroCuota}, vence el ${formatDate(c.fechaVencimiento)}` })), error, !polizaId)}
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
                  {Object.entries(TIPO_LABEL).map(([v, l]) => (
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
                  {...register('archivoUrl')} />
              </Campo>
              <Campo label="Contexto del trámite" full>
                <input className={cls.input}
                  placeholder="Póliza emitida en la renovación 2026"
                  {...register('tramiteContexto')} />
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
                <td>{TIPO_LABEL[d.tipo]}</td>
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
