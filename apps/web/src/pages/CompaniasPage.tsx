import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import api from '@/lib/api';
import { numeroOpcional } from '@/lib/zod';
import { PeriodicidadRefacturacion } from '@gestion-pas/types';
import { useAuth } from '@/context/AuthContext';
import { etiqueta } from '@/lib/etiquetas';
import { Campo, PieFormulario } from '@/components/Campo';
import { Encabezado } from '@/components/Pagina';
import Ventana from '@/components/Ventana';
import { cn, cls } from '@/lib/cn';

/* ── Types ───────────────────────────────────────────────── */
interface Compania {
  id: string; nombre: string;
  periodoDGraciaDias: number | null;
  periodicidadRefacturacion: PeriodicidadRefacturacion | null;
  mecanismoNotificacion: string | null;
}

/* ── Helpers ─────────────────────────────────────────────── */
const PERIOD_LABEL: Record<PeriodicidadRefacturacion, string> = {
  [PeriodicidadRefacturacion.MENSUAL]:    'Mensual',
  [PeriodicidadRefacturacion.TRIMESTRAL]: 'Trimestral',
  [PeriodicidadRefacturacion.SEMESTRAL]:  'Semestral',
  [PeriodicidadRefacturacion.ANUAL]:      'Anual',
};

/* ── Schema ──────────────────────────────────────────────── */
const schema = z.object({
  nombre: z.string().min(2, 'Requerido'),
  periodoDGraciaDias: numeroOpcional(z.number().int().min(0).max(999, 'Máximo 999')),
  periodicidadRefacturacion: z.nativeEnum(PeriodicidadRefacturacion).optional().or(z.literal('')),
  mecanismoNotificacion: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

/* ── Form modal ──────────────────────────────────────────── */
/** Alta de una compañía nueva o, si recibe `compania`, edición de una existente */
function CompaniaForm({ onClose, compania }: { onClose: () => void; compania?: Compania }) {
  const qc = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<FormValues>({
      resolver: zodResolver(schema),
      defaultValues: compania && {
        nombre: compania.nombre,
        periodoDGraciaDias: compania.periodoDGraciaDias ?? undefined,
        periodicidadRefacturacion: compania.periodicidadRefacturacion ?? '',
        mecanismoNotificacion: compania.mecanismoNotificacion ?? '',
      },
    });

  const mutation = useMutation({
    mutationFn: (data: FormValues) => {
      const body = {
        ...data,
        periodicidadRefacturacion: data.periodicidadRefacturacion || undefined,
        periodoDGraciaDias: data.periodoDGraciaDias ?? undefined,
      };
      return compania ? api.patch(`/companias/${compania.id}`, body) : api.post('/companias', body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['companias-list'] }); onClose(); },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setServerError(msg ?? 'Ocurrió un error.');
    },
  });

  return (
    <Ventana titulo={compania ? 'Editar compañía aseguradora' : 'Nueva compañía aseguradora'} onClose={onClose}>
          <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo label="Nombre *" error={errors.nombre?.message} full>
                <input className={cn(cls.input, errors.nombre && cls.inputError)} maxLength={200} {...register('nombre')} />
              </Campo>
              <Campo label="Días de gracia" error={errors.periodoDGraciaDias?.message}>
                <input type="number" min="0" className={cls.input} placeholder="5" {...register('periodoDGraciaDias')} />
              </Campo>
              <Campo label="Periodicidad refacturación">
                <select className={cls.select} {...register('periodicidadRefacturacion')}>
                  <option value="">Sin definir</option>
                  {Object.entries(PERIOD_LABEL).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </Campo>
              <Campo label="Mecanismo de notificación" full>
                <input className={cls.input} placeholder="portal / email / ninguno" maxLength={200} {...register('mecanismoNotificacion')} />
              </Campo>
            </div>
            <PieFormulario onClose={onClose} guardando={isSubmitting} error={serverError} />
          </form>
    </Ventana>
  );
}

/* ── Página ──────────────────────────────────────────────── */
export default function CompaniasPage() {
  const { isOrganizador } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [editando, setEditando] = useState<Compania | null>(null);

  const { data: companias = [], isLoading } = useQuery<Compania[]>({
    queryKey: ['companias-list'],
    queryFn: () => api.get('/companias').then((r) => r.data),
  });

  return (
    <div>
      <Encabezado titulo="Compañías">
        {isOrganizador && (
          <button type="button" onClick={() => setShowForm(true)} className={cn(cls.btn, cls.btnMd, cls.btnPrimary)}>Nueva compañía</button>
        )}
      </Encabezado>

      <div className="surface">
        <table className={cls.table}>
          <thead>
            <tr>
              <th>Compañía</th>
              <th>Período de gracia</th>
              <th>Refacturación</th>
              <th>Canal de notificación</th>
              <th><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={5}>Cargando…</td></tr>}
            {!isLoading && companias.length === 0 && <tr><td colSpan={5}>No hay compañías registradas.</td></tr>}
            {companias.map((c) => (
              <tr key={c.id}>
                <td>{c.nombre}</td>
                <td data-rotulo="Gracia:">{c.periodoDGraciaDias != null ? `${c.periodoDGraciaDias} días` : 'Sin definir'}</td>
                <td data-rotulo="Refacturación:">{c.periodicidadRefacturacion ? PERIOD_LABEL[c.periodicidadRefacturacion] : 'Sin definir'}</td>
                <td data-rotulo="Notifica por:">{etiqueta(c.mecanismoNotificacion)}</td>
                <td className="md:text-right">
                  <span className="inline-flex gap-6 whitespace-nowrap">
                    <Link to={`/polizas?compania=${c.id}`} className="enlace py-2.5">Ver pólizas</Link>
                    {isOrganizador && <button type="button" onClick={() => setEditando(c)} className="enlace py-2.5">Editar</button>}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && <CompaniaForm onClose={() => setShowForm(false)} />}
      {editando && <CompaniaForm compania={editando} onClose={() => setEditando(null)} />}
    </div>
  );
}
