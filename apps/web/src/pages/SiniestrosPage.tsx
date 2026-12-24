import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '@/lib/api';
import { formatDate } from '@/lib/format';
import { EntidadDocumento, EstadoSiniestro, TipoSiniestro, TipoBien } from '@gestion-pas/types';
import { useAuth } from '@/context/AuthContext';
import { cn, cls, estadoSiniestroBadge } from '@/lib/cn';
import { Campo } from '@/components/Campo';
import DibujoBien from '@/components/DibujoBien';
import { Datos, Encabezado, Filtrado, Mensaje, Volver } from '@/components/Pagina';
import { DocumentosDe, EnlaceBien, EnlaceCelda, EnlaceCompania, EnlaceProductor, FilaEnlace, PolizaDelSiniestro } from '@/components/Relacionados';
import PasosEstado from '@/components/PasosEstado';
import { descripcionBien, etiqueta, nombreBien } from '@/lib/etiquetas';
import { nombreZona, ZONAS } from '@/lib/zonas';
import { hoyISO } from '@/lib/fechas';
import { fechaNoFutura } from '@/lib/zod';
import CommentThread from '@/components/CommentThread';

/* ── Tipos ──────────────────────────────────────────────── */
interface Ref { id: string; nombre: string }
interface BienRef { id: string; tipo: TipoBien; patente?: string | null; marca?: string | null; modelo?: string | null }
interface Siniestro {
  id: string; tipo: TipoSiniestro; estado: EstadoSiniestro;
  fechaOcurrencia: string; horaOcurrencia: string | null;
  lugarOcurrencia: string | null; relato: string | null;
  datosTerceros: string | null; numeroDenunciaCompania: string | null;
  zonasAfectadas?: string[];
  asegurado: Ref; bien: BienRef; productor: Ref; compania: Ref;
}

/* ── Schema alta ─────────────────────────────────────────── */
const schema = z.object({
  tipo: z.nativeEnum(TipoSiniestro),
  fechaOcurrencia: fechaNoFutura(z.string().min(1, 'Requerido')),
  horaOcurrencia: z.string().regex(/^\d{2}:\d{2}$/, 'Formato HH:MM').optional().or(z.literal('')),
  lugarOcurrencia: z.string().optional(),
  relato: z.string().optional(),
  datosTerceros: z.string().optional(),
  numeroDenunciaCompania: z.string().optional(),
  aseguradoId: z.string().uuid('Requerido'),
  bienId: z.string().uuid('Requerido'),
  productorId: z.string().uuid('Requerido'),
  companiaId: z.string().uuid('Requerido'),
});
type FormValues = z.infer<typeof schema>;

const TIPOS_AUTO: TipoSiniestro[] = [TipoSiniestro.COLISION, TipoSiniestro.ROBO_TOTAL, TipoSiniestro.ROBO_AUTOPARTES];
const SIN_DATOS: never[] = [];

/* ══════════════════════════════════════════════════════════
   NUEVO SINIESTRO
══════════════════════════════════════════════════════════ */
function NuevoSiniestro() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuth();
  const fixedAseguradoId = user?.aseguradoId ?? null;
  const fixedProductorId = user?.productorId ?? null;

  /* Datos que manda la póliza cuando se entra desde ahí */
  const [searchParams] = useSearchParams();
  const previo = {
    asegurado: searchParams.get('asegurado') ?? '',
    bien: searchParams.get('bien') ?? '',
    compania: searchParams.get('compania') ?? '',
  };

  const [serverError, setServerError] = useState<string | null>(null);
  const [zonasAfectadas, setZonasAfectadas] = useState<string[]>([]);
  const alternarZona = (id: string) =>
    setZonasAfectadas((z) => (z.includes(id) ? z.filter((x) => x !== id) : [...z, id]));

  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } =
    useForm<FormValues>({
      resolver: zodResolver(schema),
      defaultValues: {
        tipo: TipoSiniestro.COLISION,
        aseguradoId: fixedAseguradoId ?? '',
        productorId: fixedProductorId ?? '',
      },
    });

  const { data: propioAsegurado } = useQuery<Ref & { productor?: Ref }>({
    queryKey: ['asegurado-propio', fixedAseguradoId],
    queryFn: () => api.get(`/asegurados/${fixedAseguradoId}`).then((r) => r.data),
    enabled: !!fixedAseguradoId,
  });

  useEffect(() => {
    if (propioAsegurado?.productor?.id) {
      setValue('productorId', propioAsegurado.productor.id);
    }
  }, [propioAsegurado, setValue]);

  const { data: asegurados = SIN_DATOS as (Ref & { productor?: Ref })[] } = useQuery<(Ref & { productor?: Ref })[]>({
    queryKey: ['asegurados'],
    queryFn: () => api.get('/asegurados').then((r) => r.data),
    enabled: !fixedAseguradoId,
  });

  const { data: productores = [] } = useQuery<Ref[]>({
    queryKey: ['productores'],
    queryFn: () => api.get('/productores').then((r) => r.data),
    enabled: !fixedAseguradoId && !fixedProductorId,
  });

  const { data: companias = SIN_DATOS as Ref[] } = useQuery<Ref[]>({
    queryKey: ['companias'],
    queryFn: () => api.get('/companias').then((r) => r.data),
  });

  const aseguradoSeleccionado = watch('aseguradoId');
  const tipoActual = watch('tipo');

  useEffect(() => {
    if (!fixedAseguradoId && !fixedProductorId && aseguradoSeleccionado) {
      const found = asegurados.find((a) => a.id === aseguradoSeleccionado);
      if (found?.productor?.id) setValue('productorId', found.productor.id);
    }
  }, [aseguradoSeleccionado, asegurados, fixedAseguradoId, fixedProductorId, setValue]);

  useEffect(() => {
    if (!fixedAseguradoId && fixedProductorId && aseguradoSeleccionado) {
      setValue('productorId', fixedProductorId);
    }
  }, [aseguradoSeleccionado, fixedAseguradoId, fixedProductorId, setValue]);

  const efectivoAseguradoId = fixedAseguradoId ?? aseguradoSeleccionado;
  const { data: bienes } = useQuery<BienRef[]>({
    queryKey: ['bienes-form', efectivoAseguradoId],
    queryFn: () => api.get(`/bienes/asegurado/${efectivoAseguradoId}`).then((r) => r.data),
    enabled: !!efectivoAseguradoId,
  });

  // Al cambiar de asegurado se limpia el bien, salvo el que ya viene elegido desde la póliza
  useEffect(() => {
    if (!bienes) return;
    setValue('bienId', bienes.some((b) => b.id === previo.bien) ? previo.bien : '');
  }, [bienes, previo.bien, setValue]);

  // Los desplegables se completan cuando llegan sus opciones
  useEffect(() => {
    if (!fixedAseguradoId && asegurados.some((a) => a.id === previo.asegurado)) setValue('aseguradoId', previo.asegurado);
  }, [asegurados, fixedAseguradoId, previo.asegurado, setValue]);
  useEffect(() => {
    if (companias.some((c) => c.id === previo.compania)) setValue('companiaId', previo.compania);
  }, [companias, previo.compania, setValue]);

  const bien = bienes?.find((b) => b.id === watch('bienId'));
  const esAuto = bien
    ? bien.tipo === TipoBien.AUTOMOTOR
    : TIPOS_AUTO.includes(tipoActual);

  const mutation = useMutation({
    mutationFn: (data: FormValues) => api.post('/siniestros', {
      ...data,
      zonasAfectadas: esAuto ? zonasAfectadas : undefined,
    }),
    onSuccess: ({ data }) => { qc.invalidateQueries({ queryKey: ['siniestros'] }); navigate(`/siniestros/${data.id}`, { replace: true }); },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setServerError(msg ?? 'Ocurrió un error. Intentá de nuevo.');
    },
  });

  const nombreProductor = fixedAseguradoId
    ? propioAsegurado?.productor?.nombre ?? 'Cargando…'
    : asegurados.find((a) => a.id === aseguradoSeleccionado)?.productor?.nombre ?? '—';

  return (
    <div>
      <Volver to="/siniestros">Siniestros</Volver>
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="flex flex-wrap gap-x-12 gap-y-10">
        <section className="min-w-0 flex-[999_1_560px] lg:sticky lg:top-5 lg:self-start">
          <h1 className="titulo">{esAuto ? '¿Dónde fue el daño?' : 'Nuevo siniestro'}</h1>
          <p className="mb-3 mt-3 text-lg">
            {bien ? `${descripcionBien(bien)}. ` : ''}{esAuto && 'Tocá las zonas afectadas.'}
          </p>
          {(esAuto || bien) && (
            <DibujoBien tipo={bien?.tipo ?? TipoBien.AUTOMOTOR} modelo={bien?.modelo}
              zonas={esAuto ? zonasAfectadas : []} onZona={esAuto ? alternarZona : undefined} className={esAuto ? undefined : 'max-w-xl'} />
          )}
          {esAuto && (
            <fieldset className="mt-4 grid grid-cols-2 gap-x-5 sm:grid-cols-[repeat(auto-fill,minmax(250px,1fr))]">
              <legend className="sr-only">Zonas afectadas</legend>
              {ZONAS.map((z) => (
                <label key={z.id} className="flex min-h-11 cursor-pointer items-center gap-2.5 py-1 leading-tight">
                  <input type="checkbox" className="size-5 shrink-0" checked={zonasAfectadas.includes(z.id)} onChange={() => alternarZona(z.id)} />
                  {z.nombre}
                </label>
              ))}
            </fieldset>
          )}
        </section>

        <div className="panel min-w-0 flex-[1_1_400px] self-start p-5 sm:p-[30px]">
          <h2 className="mb-5 text-[28px] font-black leading-tight">{esAuto ? 'Nuevo siniestro' : 'Datos del siniestro'}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {fixedAseguradoId ? (
              <>
                <input type="hidden" {...register('aseguradoId')} />
                <Campo label="Asegurado" full><input className={cls.input} readOnly value={propioAsegurado?.nombre ?? 'Cargando…'} /></Campo>
              </>
            ) : (
              <Campo label="Asegurado *" error={errors.aseguradoId?.message} full>
                <select className={cn(cls.select, errors.aseguradoId && cls.inputError)} {...register('aseguradoId')}>
                  <option value="">Seleccionar…</option>
                  {asegurados.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                </select>
              </Campo>
            )}

            <Campo label="Bien afectado *" error={errors.bienId?.message} full>
              <select className={cn(cls.select, errors.bienId && cls.inputError)} {...register('bienId')} disabled={!efectivoAseguradoId}>
                <option value="">{efectivoAseguradoId ? 'Seleccionar…' : 'Seleccioná un asegurado primero'}</option>
                {bienes?.map((b) => <option key={b.id} value={b.id}>{descripcionBien(b)}</option>)}
              </select>
            </Campo>

            <Campo label="Tipo *" full>
              <select className={cls.select} {...register('tipo')}>
                {Object.values(TipoSiniestro).map((t) => <option key={t} value={t}>{etiqueta(t)}</option>)}
              </select>
            </Campo>

            <Campo label="Fecha *" error={errors.fechaOcurrencia?.message}>
              <input type="date" max={hoyISO()} className={cn(cls.input, errors.fechaOcurrencia && cls.inputError)} {...register('fechaOcurrencia')} />
            </Campo>
            <Campo label="Hora" error={errors.horaOcurrencia?.message}>
              <input type="time" className={cn(cls.input, errors.horaOcurrencia && cls.inputError)} {...register('horaOcurrencia')} />
            </Campo>

            <Campo label="Lugar" full><input className={cls.input} maxLength={500} {...register('lugarOcurrencia')} /></Campo>
            <Campo label="Relato" full><textarea className={cls.textarea} rows={4} {...register('relato')} /></Campo>
            <Campo label="Datos de terceros" full>
              <textarea className={cls.textarea} rows={2} placeholder="Nombre, patente, compañía" {...register('datosTerceros')} />
            </Campo>

            <Campo label="Compañía aseguradora *" error={errors.companiaId?.message} full>
              <select className={cn(cls.select, errors.companiaId && cls.inputError)} {...register('companiaId')}>
                <option value="">Seleccionar…</option>
                {companias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </Campo>

            {fixedAseguradoId || fixedProductorId ? (
              <>
                <input type="hidden" {...register('productorId')} />
                <Campo label="Productor" full><input className={cls.input} readOnly value={nombreProductor} /></Campo>
              </>
            ) : (
              <Campo label="Productor *" error={errors.productorId?.message} full>
                <select className={cn(cls.select, errors.productorId && cls.inputError)} {...register('productorId')}>
                  <option value="">Seleccionar…</option>
                  {productores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                </select>
              </Campo>
            )}

            <Campo label="Número de denuncia en la compañía" full><input className={cls.input} maxLength={100} {...register('numeroDenunciaCompania')} /></Campo>
          </div>

          {serverError && <p role="alert" className={cn(cls.aviso, 'mt-5')}>{serverError}</p>}
          <button type="submit" disabled={isSubmitting} className={cn(cls.btn, cls.btnMd, cls.btnPrimary, 'mt-6 w-full')}>
            {isSubmitting ? 'Registrando…' : 'Registrar siniestro'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   DETALLE
══════════════════════════════════════════════════════════ */
function SiniestroDetalle({ id }: { id: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isAsegurado = user?.perfil === 'asegurado';

  const { data: siniestro, isLoading } = useQuery<Siniestro>({
    queryKey: ['siniestro', id],
    queryFn: () => api.get(`/siniestros/${id}`).then((r) => r.data),
  });

  const patchEstado = useMutation({
    mutationFn: (data: { estado: EstadoSiniestro; numeroDenunciaCompania?: string }) =>
      api.patch(`/siniestros/${id}/estado`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['siniestro', id] });
      qc.invalidateQueries({ queryKey: ['siniestros'] });
    },
  });

  const [nuevaNumDenuncia, setNuevaNumDenuncia] = useState('');

  if (isLoading) return <Mensaje>Cargando…</Mensaje>;
  if (!siniestro) return <><Volver to="/siniestros">Siniestros</Volver><Mensaje>Siniestro no encontrado.</Mensaje></>;

  const { bien, estado } = siniestro;
  const esAuto = bien.tipo === TipoBien.AUTOMOTOR;
  const zonas = siniestro.zonasAfectadas ?? [];
  const enTramite = estado === EstadoSiniestro.ABIERTO || estado === EstadoSiniestro.EN_GESTION;
  const cambiar = (nuevo: EstadoSiniestro) =>
    patchEstado.mutate({ estado: nuevo, numeroDenunciaCompania: nuevaNumDenuncia || undefined });

  return (
    <div>
      <Volver to="/siniestros">Siniestros</Volver>

      <div className="flex flex-wrap gap-x-12 gap-y-8 pb-10">
        <section className="min-w-0 flex-[999_1_560px]">
          <h1 className="titulo"><Link to={`/bienes/${bien.id}`} className="hover:underline">{nombreBien(bien)}</Link></h1>
          <p className="mb-4 mt-3 text-lg">{[bien.patente, `de ${siniestro.asegurado.nombre}`].filter(Boolean).join(', ').replace(/^de/, 'De')}</p>
          <DibujoBien tipo={bien.tipo} modelo={bien.modelo} sinDatos={esAuto && !bien.marca && !bien.modelo && zonas.length === 0} zonas={zonas} className={esAuto ? undefined : 'max-w-xl'} />
          {esAuto && (zonas.length > 0
            ? <p className="mt-4 text-lg"><span className="text-mut">{zonas.length > 1 ? 'Zonas afectadas: ' : 'Zona afectada: '}</span><strong className="text-alerta">{zonas.map((z, i) => (i ? nombreZona(z).toLowerCase() : nombreZona(z))).join(', ')}</strong></p>
            : <p className="mt-4 text-mut">No se marcaron zonas de daño.</p>)}
        </section>

        <aside className="panel flex min-w-0 flex-[1_1_380px] flex-col gap-7 self-start p-6 sm:p-[30px]">
          <div>
            <h2 className="text-[28px] font-black leading-tight">{etiqueta(siniestro.tipo)}</h2>
            <p className="mb-5 text-mut">{formatDate(siniestro.fechaOcurrencia)}{siniestro.horaOcurrencia ? `, ${siniestro.horaOcurrencia.slice(0, 5)} h` : ''}</p>
            <PasosEstado estado={estado} detalle />
          </div>
          <Datos items={[
            ['Asegurado', <Link key="a" to={`/asegurados/${siniestro.asegurado.id}`} className="enlace">{siniestro.asegurado.nombre}</Link>],
            ['Bien', <EnlaceBien key="b" bien={bien} />],
            ['Póliza', <PolizaDelSiniestro key="z" siniestro={siniestro} />],
            ['Productor', <EnlaceProductor key="p" productor={siniestro.productor} />],
            ['Compañía', <EnlaceCompania key="c" compania={siniestro.compania} />],
            ['Denuncia', siniestro.numeroDenunciaCompania],
            ['Lugar', siniestro.lugarOcurrencia],
          ]} />

          {/* Gestión: organizador y productor */}
          {!isAsegurado && enTramite && (
            <div className="flex flex-col gap-2.5">
              <Campo label="Número de denuncia en la compañía">
                <input className={cls.input} value={nuevaNumDenuncia} placeholder={siniestro.numeroDenunciaCompania ?? ''} onChange={(e) => setNuevaNumDenuncia(e.target.value)} />
              </Campo>
              {estado === EstadoSiniestro.ABIERTO ? (
                <button type="button" disabled={patchEstado.isPending} className={cn(cls.btn, cls.btnMd, cls.btnPrimary, 'mt-2')} onClick={() => cambiar(EstadoSiniestro.EN_GESTION)}>
                  Pasar a en gestión
                </button>
              ) : (
                <>
                  <button type="button" disabled={patchEstado.isPending} className={cn(cls.btn, cls.btnMd, cls.btnPrimary, 'mt-2')} onClick={() => cambiar(EstadoSiniestro.RESUELTO)}>
                    Marcar como resuelto
                  </button>
                  <button type="button" disabled={patchEstado.isPending} className={cn(cls.btn, cls.btnMd, cls.btnDanger)} onClick={() => cambiar(EstadoSiniestro.RECHAZADO)}>
                    Rechazar
                  </button>
                </>
              )}
              {patchEstado.isError && <p role="alert" className={cls.error}>No se pudo cambiar el estado. Intentá de nuevo.</p>}
            </div>
          )}
        </aside>
      </div>

      <div className="grid gap-x-16 gap-y-8 pb-10 md:grid-cols-2">
        <section>
          <h2 className="subtitulo mb-2">Relato</h2>
          <p className="max-w-[65ch] whitespace-pre-line">{siniestro.relato || 'Sin relato.'}</p>
        </section>
        <section>
          <h2 className="subtitulo mb-2">Datos de terceros</h2>
          <p className="max-w-[65ch] whitespace-pre-line">{siniestro.datosTerceros || 'Sin terceros registrados.'}</p>
        </section>
      </div>

      <div className="pb-10"><DocumentosDe entidad={EntidadDocumento.SINIESTRO} id={id} /></div>

      <CommentThread entidad="siniestros" entidadId={id} />
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   LISTADO
══════════════════════════════════════════════════════════ */
function SiniestrosListado() {
  const { isAsegurado } = useAuth();
  const [searchParams] = useSearchParams();
  const filtroAseguradoId = searchParams.get('asegurado');

  const { data: siniestros = [], isLoading } = useQuery<Siniestro[]>({
    queryKey: ['siniestros'],
    queryFn: () => api.get('/siniestros').then((r) => r.data),
  });

  const rows = filtroAseguradoId
    ? siniestros.filter((s) => s.asegurado.id === filtroAseguradoId)
    : siniestros;

  return (
    <div>
      <Encabezado titulo={isAsegurado ? 'Mis siniestros' : 'Siniestros'} bajada={filtroAseguradoId && !isAsegurado && (
        <Filtrado por={rows[0]?.asegurado.nombre ?? 'este asegurado'} to="/siniestros" />
      )}>
        <Link to="/siniestros/nuevo" className={cn(cls.btn, cls.btnMd, cls.btnPrimary)}>Nuevo siniestro</Link>
      </Encabezado>

      <div className="surface">
        <table className={cls.table}>
          <thead>
            <tr>
              <th>Tipo</th>
              <th>Asegurado</th>
              <th>Bien</th>
              <th>Fecha</th>
              <th>Compañía</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={6}>Cargando…</td></tr>}
            {!isLoading && rows.length === 0 && (
              <tr><td colSpan={6}>{filtroAseguradoId ? 'Este asegurado no tiene siniestros registrados.' : 'Sin siniestros registrados.'}</td></tr>
            )}
            {rows.map((s) => (
              <FilaEnlace key={s.id} to={`/siniestros/${s.id}`}>
                <td><Link to={`/siniestros/${s.id}`}>{etiqueta(s.tipo)}</Link></td>
                <td><EnlaceCelda to={`/asegurados/${s.asegurado.id}`}>{s.asegurado.nombre}</EnlaceCelda></td>
                <td><EnlaceCelda to={`/bienes/${s.bien.id}`}>{descripcionBien(s.bien)}</EnlaceCelda></td>
                <td>{formatDate(s.fechaOcurrencia)}</td>
                <td>{s.compania.nombre}</td>
                <td><span className={cn(cls.badge, estadoSiniestroBadge[s.estado])}>{etiqueta(s.estado)}</span></td>
              </FilaEnlace>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function SiniestrosPage() {
  const { id } = useParams<{ id?: string }>();
  if (id === 'nuevo') return <NuevoSiniestro />;
  return id ? <SiniestroDetalle key={id} id={id} /> : <SiniestrosListado />;
}
