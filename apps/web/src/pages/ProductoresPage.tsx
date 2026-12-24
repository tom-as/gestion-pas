import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '@/lib/api';
import { formatDate } from '@/lib/format';
import { EstadoProductor, UserRole } from '@gestion-pas/types';
import { useAuth } from '@/context/AuthContext';
import { etiqueta } from '@/lib/etiquetas';
import { Campo, PieFormulario } from '@/components/Campo';
import { Encabezado } from '@/components/Pagina';
import { useUsuarios } from '@/lib/useUsuarios';
import Acceso from '@/components/Acceso';
import { EnlaceCelda } from '@/components/Relacionados';
import Ventana from '@/components/Ventana';
import { cn, cls } from '@/lib/cn';

/* ── Tipos ──────────────────────────────────────────────── */
interface Productor {
  id: string; nombre: string; dniCuil: string;
  telefono: string | null; email: string | null;
  fechaIncorporacion: string | null; companiasOpera: string | null;
  estado: EstadoProductor;
}

const ESTADO_BADGE: Record<EstadoProductor, string> = {
  [EstadoProductor.ACTIVO]:   cls.badgeNormal,
  [EstadoProductor.INACTIVO]: cls.badgeGris,
};

/* ── Schema ──────────────────────────────────────────────── */
const schema = z.object({
  nombre: z.string().min(2, 'Requerido'),
  dniCuil: z.string().min(7, 'Mínimo 7 caracteres'),
  telefono: z.string().optional(),
  email: z.string().email('Email inválido').optional().or(z.literal('')),
  fechaIncorporacion: z.string().optional(),
  companiasOpera: z.string().optional(),
  organizadorId: z.string().uuid(),
});
type FormValues = z.infer<typeof schema>;

/* ── Formulario modal ────────────────────────────────────── */
function ProductorForm({ onClose, organizadorId }: { onClose: () => void; organizadorId: string }) {
  const qc = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<FormValues>({
      resolver: zodResolver(schema),
      defaultValues: { organizadorId },
    });

  const mutation = useMutation({
    mutationFn: (data: FormValues) => api.post('/productores', data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['productores-list'] }); onClose(); },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setServerError(msg ?? 'Ocurrió un error.');
    },
  });

  return (
    <Ventana titulo="Nuevo productor" onClose={onClose}>
          <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
            <input type="hidden" {...register('organizadorId')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo label="Nombre completo *" error={errors.nombre?.message} full>
                <input className={cn(cls.input, errors.nombre && cls.inputError)} maxLength={200} {...register('nombre')} />
              </Campo>
              <Campo label="DNI / CUIL *" error={errors.dniCuil?.message}>
                <input className={cn(cls.input, errors.dniCuil && cls.inputError)} maxLength={20} {...register('dniCuil')} />
              </Campo>
              <Campo label="Fecha de incorporación">
                <input type="date" className={cls.input} {...register('fechaIncorporacion')} />
              </Campo>
              <Campo label="Teléfono">
                <input className={cls.input} maxLength={30} {...register('telefono')} />
              </Campo>
              <Campo label="Email" error={errors.email?.message}>
                <input type="email" className={cn(cls.input, errors.email && cls.inputError)} maxLength={200} {...register('email')} />
              </Campo>
              <Campo label="Compañías que opera" full>
                <input className={cls.input} placeholder="Federación Patronal, Galicia…" {...register('companiasOpera')} />
              </Campo>
            </div>
            <PieFormulario onClose={onClose} guardando={isSubmitting} error={serverError} />
          </form>
    </Ventana>
  );
}

/* ── Página ──────────────────────────────────────────────── */
export default function ProductoresPage() {
  const { user } = useAuth();
  const [showForm, setShowForm] = useState(false);

  const { data: productores = [], isLoading } = useQuery<Productor[]>({
    queryKey: ['productores-list'],
    queryFn: () => api.get('/productores').then((r) => r.data),
  });

  const { data: usuarios } = useUsuarios();

  const organizadorId = user?.organizadorId ?? '';

  return (
    <div>
      <Encabezado titulo="Productores">
        {organizadorId && (
          <button type="button" onClick={() => setShowForm(true)} className={cn(cls.btn, cls.btnMd, cls.btnPrimary)}>Nuevo productor</button>
        )}
      </Encabezado>

      <div className="surface">
        <table className={cls.table}>
          <thead>
            <tr>
              <th>Nombre</th>
              <th>DNI / CUIL</th>
              <th>Contacto</th>
              <th>Incorporación</th>
              <th>Compañías que opera</th>
              <th>Estado</th>
              <th>Acceso</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7}>Cargando…</td></tr>}
            {!isLoading && productores.length === 0 && <tr><td colSpan={7}>No hay productores registrados.</td></tr>}
            {productores.map((p) => (
              <tr key={p.id}>
                <td><EnlaceCelda to={`/asegurados?productor=${p.id}`}>{p.nombre}</EnlaceCelda></td>
                <td>{p.dniCuil}</td>
                <td>
                  {p.email && <span className="block [overflow-wrap:anywhere]">{p.email}</span>}
                  {p.telefono && <span className="block text-mut">{p.telefono}</span>}
                  {!p.email && !p.telefono && '—'}
                </td>
                <td data-rotulo="Desde el">{formatDate(p.fechaIncorporacion)}</td>
                <td>{p.companiasOpera ?? '—'}</td>
                <td><span className={cn(cls.badge, ESTADO_BADGE[p.estado])}>{etiqueta(p.estado)}</span></td>
                <td data-rotulo="Acceso">{usuarios ? <Acceso persona={p} perfil={UserRole.PRODUCTOR} usuario={usuarios.find((u) => u.entidadId === p.id)} /> : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && organizadorId && (
        <ProductorForm onClose={() => setShowForm(false)} organizadorId={organizadorId} />
      )}
    </div>
  );
}
