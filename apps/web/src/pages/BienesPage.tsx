import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import api from '@/lib/api';
import { numeroOpcional } from '@/lib/zod';
import { formatImporte } from '@/lib/format';
import { Campo, PieFormulario } from '@/components/Campo';
import DibujoBien from '@/components/DibujoBien';
import { Encabezado, Mensaje, Volver } from '@/components/Pagina';
import { etiqueta, nombreBien } from '@/lib/etiquetas';
import Ventana from '@/components/Ventana';
import { cn, cls } from '@/lib/cn';
import { useAuth } from '@/context/AuthContext';
import { TipoBien, UserRole } from '@gestion-pas/types';

/* ── Tipos ──────────────────────────────────────────────── */
interface Bien {
  id: string; tipo: TipoBien; sumaAsegurada: number | null;
  patente: string | null; marca: string | null; modelo: string | null;
  version: string | null; anioFabricacion: number | null;
  tieneGnc: boolean | null; uso: string | null;
  asegurado?: { id: string; nombre: string };
}
interface Asegurado { id: string; nombre: string }

/* ── Schema alta ─────────────────────────────────────────── */
const baseSchema = z.object({
  tipo: z.nativeEnum(TipoBien),
  sumaAsegurada: numeroOpcional(),
  aseguradoId: z.string().uuid('Selecciona un asegurado'),
  patente: z.string().optional(),
  marca: z.string().optional(),
  modelo: z.string().optional(),
  version: z.string().optional(),
  anioFabricacion: numeroOpcional(z.number().int().min(1900, 'Año inválido').max(new Date().getFullYear() + 1, 'Año inválido')),
  tieneGnc: z.boolean().optional(),
  uso: z.string().optional(),
});
type FormValues = z.infer<typeof baseSchema>;

/* ── Formulario modal ────────────────────────────────────── */
function BienForm({
  onClose,
  asegurados,
  defaultAseguradoId,
}: {
  onClose: () => void;
  asegurados: Asegurado[];
  defaultAseguradoId?: string;
}) {
  const qc = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const { register, handleSubmit, control, formState: { errors, isSubmitting } } =
    useForm<FormValues>({
      resolver: zodResolver(baseSchema),
      defaultValues: { tipo: TipoBien.AUTOMOTOR, aseguradoId: defaultAseguradoId ?? '' },
    });

  const tipo = useWatch({ control, name: 'tipo' });
  const isAuto = tipo === TipoBien.AUTOMOTOR;

  const mutation = useMutation({
    mutationFn: (data: FormValues) => api.post('/bienes', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bienes'] });
      onClose();
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      setServerError(msg ?? 'Ocurrió un error. Intentá de nuevo.');
    },
  });

  return (
    <Ventana titulo="Nuevo bien asegurado" onClose={onClose}>
          <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo label="Tipo de bien *">
                <select className={cls.select} {...register('tipo')}>
                  <option value={TipoBien.AUTOMOTOR}>Automotor</option>
                  <option value={TipoBien.HOGAR}>Hogar</option>
                  <option value={TipoBien.VIDA}>Vida</option>
                  <option value={TipoBien.OTRO}>Otro</option>
                </select>
              </Campo>

              <Campo label="Suma asegurada">
                <input type="number" className={cls.input} {...register('sumaAsegurada')} />
              </Campo>

              <Campo label="Asegurado titular *" error={errors.aseguradoId?.message} full>
                {defaultAseguradoId ? (
                  <>
                    <input type="hidden" {...register('aseguradoId')} />
                    <input
                      className={cls.input}
                      readOnly
                      value={asegurados.find((a) => a.id === defaultAseguradoId)?.nombre ?? 'Cargando…'}
                    />
                  </>
                ) : (
                  <>
                    <select
                      className={cn(cls.select, errors.aseguradoId && cls.inputError)}
                      {...register('aseguradoId')}
                    >
                      <option value="">Seleccionar…</option>
                      {asegurados.map((a) => (
                        <option key={a.id} value={a.id}>{a.nombre}</option>
                      ))}
                    </select>
                  </>
                )}
              </Campo>

              {isAuto && (
                <>
                  <Campo label="Patente">
                    <input className={cls.input} placeholder="AB123CD" {...register('patente')} />
                  </Campo>
                  <Campo label="Año de fabricación" error={errors.anioFabricacion?.message}>
                    <input type="number" className={cls.input} placeholder="2021" {...register('anioFabricacion')} />
                  </Campo>
                  <Campo label="Marca">
                    <input className={cls.input} placeholder="Peugeot" {...register('marca')} />
                  </Campo>
                  <Campo label="Modelo">
                    <input className={cls.input} placeholder="208" {...register('modelo')} />
                  </Campo>
                  <Campo label="Versión" full>
                    <input className={cls.input} placeholder="Active 1.2 PureTech" {...register('version')} />
                  </Campo>
                  <Campo label="Uso">
                    <select className={cls.select} {...register('uso')}>
                      <option value="">Seleccionar…</option>
                      <option value="particular">Particular</option>
                      <option value="comercial">Comercial</option>
                    </select>
                  </Campo>
                  <div className="flex items-end pb-2">
                    <label className="flex items-center gap-2 text-sm txt-secondary cursor-pointer">
                      <input type="checkbox" className="w-4 h-4 rounded accent-brand-600" {...register('tieneGnc')} />
                      Tiene GNC
                    </label>
                  </div>
                </>
              )}
            </div>

            <PieFormulario onClose={onClose} guardando={isSubmitting} error={serverError} />
          </form>
    </Ventana>
  );
}

/* ── Datos que le faltan a un bien ───────────────────────── */
function camposFaltantes(b: Bien): string[] {
  const faltan: string[] = [];
  if (b.tipo === TipoBien.AUTOMOTOR) {
    if (!b.patente) faltan.push('patente');
    if (!b.marca) faltan.push('marca');
    if (!b.modelo) faltan.push('modelo');
    if (!b.anioFabricacion) faltan.push('año');
  }
  if (b.sumaAsegurada === null) faltan.push('suma asegurada');
  return faltan;
}

function textoFaltantes(faltan: string[]): string {
  const lista = faltan.length > 1 ? `${faltan.slice(0, -1).join(', ')} y ${faltan[faltan.length - 1]}` : faltan[0];
  return `${faltan.length > 1 ? 'Faltan' : 'Falta'} ${lista}`;
}

function TarjetaBien({ bien, mostrarAsegurado }: { bien: Bien; mostrarAsegurado: boolean }) {
  const faltan = camposFaltantes(bien);
  const esAuto = bien.tipo === TipoBien.AUTOMOTOR;
  const detalle = [bien.version, bien.anioFabricacion, bien.tieneGnc && 'GNC'].filter(Boolean).join(', ');
  return (
    <li className="min-w-0">
      <DibujoBien tipo={bien.tipo} modelo={bien.modelo} sinDatos={esAuto && !bien.marca && !bien.modelo} />
      <p className="mt-3 flex items-baseline justify-between gap-3">
        <span className="text-xl font-black leading-tight">{nombreBien(bien)}</span>
        {bien.patente && <span className="text-mut">{bien.patente}</span>}
      </p>
      {mostrarAsegurado && bien.asegurado && (
        <p><Link to={`/asegurados/${bien.asegurado.id}`} className="inline-block py-0.5 underline-offset-3 hover:underline">{bien.asegurado.nombre}</Link></p>
      )}
      {detalle && <p className="text-mut">{detalle}</p>}
      {bien.sumaAsegurada !== null && <p className="font-bold">{formatImporte(bien.sumaAsegurada)}</p>}
      {faltan.length > 0 && <p className="font-bold text-alerta">{textoFaltantes(faltan)}</p>}
    </li>
  );
}

const TIPOS = [TipoBien.AUTOMOTOR, TipoBien.HOGAR, TipoBien.VIDA, TipoBien.OTRO];
const INCOMPLETOS = 'incompletos';

/* ── Página ──────────────────────────────────────────────── */
export default function BienesPage() {
  const { aseguradoId } = useParams<{ aseguradoId?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');

  const isAsegurado = user?.perfil === UserRole.ASEGURADO;
  const canManage   = user?.perfil === UserRole.ORGANIZADOR || user?.perfil === UserRole.PRODUCTOR;

  const ownAseguradoId       = isAsegurado ? (user?.aseguradoId ?? undefined) : undefined;
  const effectiveAseguradoId = aseguradoId ?? ownAseguradoId;

  /* Un asegurado en particular, o todos (organizador y productor) */
  const { data: todos = [], isLoading } = useQuery<Bien[]>({
    queryKey: effectiveAseguradoId ? ['bienes', 'asegurado', effectiveAseguradoId] : ['bienes', 'all'],
    queryFn: () => api.get(effectiveAseguradoId ? `/bienes/asegurado/${effectiveAseguradoId}` : '/bienes').then((r) => r.data),
  });

  const { data: asegurados = [] } = useQuery<Asegurado[]>({
    queryKey: ['asegurados'],
    queryFn: () => api.get('/asegurados').then((r) => r.data),
    enabled: canManage,
  });

  /* El filtro va en la URL, así las notificaciones pueden abrir "Incompletos" */
  const ver = searchParams.get('ver') ?? '';
  const filtros = [
    { id: '', texto: 'Todos', cantidad: todos.length },
    ...TIPOS.map((t) => ({ id: t as string, texto: etiqueta(t), cantidad: todos.filter((b) => b.tipo === t).length })),
    { id: INCOMPLETOS, texto: 'Incompletos', cantidad: todos.filter((b) => camposFaltantes(b).length > 0).length },
  ].filter((f) => f.id === '' || f.cantidad > 0 || f.id === ver);

  const bienes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return todos.filter((b) =>
      (!ver || (ver === INCOMPLETOS ? camposFaltantes(b).length > 0 : b.tipo === ver)) &&
      (!q || [b.patente, b.marca, b.modelo, b.version, b.asegurado?.nombre].some((t) => t?.toLowerCase().includes(q))));
  }, [todos, ver, search]);

  const titular = aseguradoId ? asegurados.find((a) => a.id === aseguradoId)?.nombre : undefined;

  return (
    <div>
      {aseguradoId && canManage && <Volver to={`/asegurados/${aseguradoId}`}>{titular ?? 'Asegurado'}</Volver>}
      <Encabezado titulo={isAsegurado ? 'Mis bienes' : 'Bienes'} bajada={titular && `De ${titular}`}>
        {canManage && (
          <button type="button" className={cn(cls.btn, cls.btnMd, cls.btnPrimary)} onClick={() => setShowForm(true)}>Nuevo bien</button>
        )}
      </Encabezado>

      <div className="mb-9 flex flex-col gap-4 lg:flex-row lg:items-center">
        <div role="group" aria-label="Filtrar bienes" className="flex flex-wrap gap-2">
          {filtros.map((f) => {
            const activo = f.id === ver;
            const alerta = f.id === INCOMPLETOS;
            return (
              <button key={f.id} type="button" aria-pressed={activo}
                onClick={() => setSearchParams(f.id ? { ver: f.id } : {}, { replace: true })}
                className={cn('min-h-11 rounded-lg border-[1.5px] px-4 font-bold',
                  activo
                    ? alerta ? 'border-alerta bg-alerta text-[var(--sobre-alerta)]' : 'border-ink bg-ink text-[var(--sobre-ink)]'
                    : alerta ? 'border-alerta text-alerta hover:bg-suave' : 'border-[var(--borde-campo)] hover:bg-suave')}>
                {f.texto} {f.cantidad}
              </button>
            );
          })}
        </div>
        {!effectiveAseguradoId && (
          <input type="search" aria-label="Buscar bien" placeholder="Patente, marca o asegurado" value={search}
            onChange={(e) => setSearch(e.target.value)} className={cn(cls.input, 'lg:ml-auto lg:max-w-80')} />
        )}
      </div>

      {isLoading && <Mensaje>Cargando…</Mensaje>}
      {!isLoading && bienes.length === 0 && <Mensaje>{todos.length > 0 ? 'Ningún bien coincide con el filtro.' : 'Sin bienes registrados.'}</Mensaje>}

      <ul className="grid gap-x-8 gap-y-10 sm:grid-cols-[repeat(auto-fill,minmax(250px,1fr))]">
        {bienes.map((b) => <TarjetaBien key={b.id} bien={b} mostrarAsegurado={!effectiveAseguradoId} />)}
      </ul>

      {showForm && canManage && (
        <BienForm onClose={() => setShowForm(false)} asegurados={asegurados} defaultAseguradoId={aseguradoId} />
      )}
    </div>
  );
}
