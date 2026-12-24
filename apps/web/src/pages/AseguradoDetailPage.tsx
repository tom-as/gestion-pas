import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '@/lib/api';
import { formatDate, formatImporte } from '@/lib/format';
import { etiqueta, nombreBien } from '@/lib/etiquetas';
import { Campo, PieFormulario } from '@/components/Campo';
import { Datos, Encabezado, Mensaje, Volver } from '@/components/Pagina';
import { useUsuarios } from '@/lib/useUsuarios';
import Acceso from '@/components/Acceso';
import { EnlaceProductor } from '@/components/Relacionados';
import Ventana from '@/components/Ventana';
import { cn, cls, estadoPolicaBadge } from '@/lib/cn';
import { hoyISO } from '@/lib/fechas';
import { fechaNoFutura } from '@/lib/zod';
import { useAuth } from '@/context/AuthContext';
import { EstadoPoliza, UserRole } from '@gestion-pas/types';

/* ── Tipos ──────────────────────────────────────────────── */
interface Bien {
  id: string; tipo: string;
  patente?: string | null; marca?: string | null; modelo?: string | null;
  version?: string | null; anioFabricacion?: number | null;
  sumaAsegurada?: number | null;
}
interface Poliza {
  id: string; numeroPoliza: string; estado: EstadoPoliza;
  vigenciaInicio: string; vigenciaFin: string;
  importeCuotaVigente: number;
  compania: { id: string; nombre: string };
  bien: { id: string; tipo: string };
}
interface Asegurado {
  id: string; nombre: string; dniCuil: string;
  fechaNacimiento: string | null; direccion: string | null;
  codigoPostal: string | null; telefono: string | null;
  email: string | null;
  productor: { id: string; nombre: string } | null;
  bienes: Bien[];
  polizas: Poliza[];
}

/* ── Schema edición ──────────────────────────────────────── */
const editSchema = z.object({
  nombre:          z.string().min(2, 'Requerido'),
  fechaNacimiento: fechaNoFutura().optional(),
  telefono:        z.string().optional(),
  email:           z.string().email('Email inválido').optional().or(z.literal('')),
  direccion:       z.string().optional(),
  codigoPostal:    z.string().optional(),
});
type EditValues = z.infer<typeof editSchema>;

/* ── Modal de edición ────────────────────────────────────── */
function EditModal({ asegurado, onClose }: { asegurado: Asegurado; onClose: () => void }) {
  const qc = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<EditValues>({
      resolver: zodResolver(editSchema),
      defaultValues: {
        nombre:          asegurado.nombre,
        fechaNacimiento: asegurado.fechaNacimiento?.slice(0, 10) ?? '',
        telefono:        asegurado.telefono ?? '',
        email:           asegurado.email ?? '',
        direccion:       asegurado.direccion ?? '',
        codigoPostal:    asegurado.codigoPostal ?? '',
      },
    });

  const mutation = useMutation({
    mutationFn: (data: EditValues) => api.patch(`/asegurados/${asegurado.id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['asegurado', asegurado.id] });
      onClose();
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setServerError(msg ?? 'Ocurrió un error.');
    },
  });

  return (
    <Ventana titulo="Editar asegurado" onClose={onClose}>
          <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo label="Nombre completo *" error={errors.nombre?.message} full>
                <input className={cn(cls.input, errors.nombre && cls.inputError)} maxLength={200} {...register('nombre')} />
              </Campo>
              <Campo label="Fecha de nacimiento" error={errors.fechaNacimiento?.message}>
                <input type="date" max={hoyISO()} className={cls.input} {...register('fechaNacimiento')} />
              </Campo>
              <Campo label="Teléfono">
                <input className={cls.input} maxLength={30} {...register('telefono')} />
              </Campo>
              <Campo label="Email" error={errors.email?.message} full>
                <input type="email" className={cn(cls.input, errors.email && cls.inputError)} maxLength={200} {...register('email')} />
              </Campo>
              <Campo label="Dirección" full>
                <input className={cls.input} maxLength={300} {...register('direccion')} />
              </Campo>
              <Campo label="Código postal">
                <input className={cls.input} maxLength={10} {...register('codigoPostal')} />
              </Campo>
            </div>

            <PieFormulario onClose={onClose} guardando={isSubmitting} error={serverError} texto="Guardar cambios" />
          </form>
    </Ventana>
  );
}

/* ══════════════════════════════════════════════════════════
   PÁGINA PRINCIPAL
══════════════════════════════════════════════════════════ */
export default function AseguradoDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);

  const canEdit = user?.perfil === UserRole.ORGANIZADOR || user?.perfil === UserRole.PRODUCTOR;

  const { data: asegurado, isLoading, isError } = useQuery<Asegurado>({
    queryKey: ['asegurado', id],
    queryFn: () => api.get(`/asegurados/${id}`).then((r) => r.data),
    enabled: !!id,
  });

  const esOrganizador = user?.perfil === UserRole.ORGANIZADOR;
  const { data: usuarios } = useUsuarios(id, esOrganizador && !!id);

  if (isLoading) return <Mensaje>Cargando…</Mensaje>;
  if (isError || !asegurado) return <><Volver to="/asegurados">Asegurados</Volver><Mensaje>No se pudo cargar el asegurado.</Mensaje></>;

  return (
    <div>
      {canEdit && <Volver to="/asegurados">Asegurados</Volver>}
      <Encabezado titulo={asegurado.nombre} bajada={`DNI / CUIL ${asegurado.dniCuil}`}>
        {canEdit && (
          <button type="button" onClick={() => setEditing(true)} className={cn(cls.btn, cls.btnMd, cls.btnSecond)}>Editar datos</button>
        )}
      </Encabezado>

      <Datos className="mb-8" items={[
        ['Nacimiento', formatDate(asegurado.fechaNacimiento)],
        ['Teléfono', asegurado.telefono],
        ['Email', asegurado.email],
        ['Dirección', [asegurado.direccion, asegurado.codigoPostal && `CP ${asegurado.codigoPostal}`].filter(Boolean).join(', ')],
        ['Productor', <EnlaceProductor key="p" productor={asegurado.productor} />],
        ...(usuarios ? [['Acceso al sistema', <Acceso key="a" persona={asegurado} perfil={UserRole.ASEGURADO} usuario={usuarios[0]} />] as [string, React.ReactNode]] : []),
      ]} />

      <nav aria-label={`Trámites de ${asegurado.nombre}`} className="mb-10 flex flex-wrap gap-x-7">
        <Link to={canEdit ? `/bienes/asegurado/${asegurado.id}` : '/bienes'} className="enlace py-2.5">Bienes</Link>
        <Link to={`/siniestros?asegurado=${asegurado.id}`} className="enlace py-2.5">Siniestros</Link>
        <Link to={`/reclamos?asegurado=${asegurado.id}`} className="enlace py-2.5">Reclamos</Link>
        {canEdit && <Link to={`/documentos?asegurado=${asegurado.id}`} className="enlace py-2.5">Documentos</Link>}
      </nav>

      <div className="banda banda-final">
        <div className="flex flex-wrap gap-x-16 gap-y-10">
          <section className="min-w-0 flex-[3_1_420px]">
            <h2 className="subtitulo mb-3">Pólizas</h2>
            {asegurado.polizas.length === 0 && <p className="border-t border-linea py-4 text-mut">Sin pólizas registradas.</p>}
            <ul>
              {asegurado.polizas.map((p) => (
                <li key={p.id} className="border-t border-linea">
                  <Link to={`/polizas/${p.id}`} className="group flex items-baseline justify-between gap-4 py-4">
                    <span>
                      <strong className="block text-lg group-hover:underline">{p.numeroPoliza}</strong>
                      <span className="text-mut">{p.compania?.nombre ?? '—'}, hasta el {formatDate(p.vigenciaFin)}</span>
                    </span>
                    <span className="text-right">
                      <strong className="block text-lg">{formatImporte(p.importeCuotaVigente)}</strong>
                      <span className={estadoPolicaBadge[p.estado]}>{etiqueta(p.estado)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="min-w-0 flex-[2_1_320px]">
            <h2 className="subtitulo mb-3">Bienes</h2>
            {asegurado.bienes.length === 0 && <p className="border-t border-linea py-4 text-mut">Sin bienes registrados.</p>}
            <ul>
              {asegurado.bienes.map((b) => (
                <li key={b.id} className="border-t border-linea">
                  <Link to={`/bienes/${b.id}`} className="group flex items-baseline justify-between gap-4 py-4">
                  <span>
                    <strong className="block text-lg group-hover:underline">{nombreBien(b)}</strong>
                    <span className="text-mut">{b.patente ?? (b.tipo === 'automotor' ? 'Sin patente' : '')}</span>
                  </span>
                  <strong className="text-lg">{b.sumaAsegurada ? formatImporte(b.sumaAsegurada) : <span className="text-base text-alerta">Falta la suma</span>}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {editing && <EditModal asegurado={asegurado} onClose={() => setEditing(false)} />}
    </div>
  );
}
