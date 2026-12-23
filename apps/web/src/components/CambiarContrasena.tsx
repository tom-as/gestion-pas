import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '@/lib/api';
import { mensajeError } from '@/lib/errores';
import { cn, cls } from '@/lib/cn';
import { PieFormulario } from './Campo';
import CampoContrasena from './CampoContrasena';
import Ventana from './Ventana';

const schema = z.object({
  actual: z.string().min(1, 'Requerido'),
  nueva: z.string().min(6, 'Mínimo 6 caracteres').max(72, 'Máximo 72 caracteres'),
  repetida: z.string(),
}).refine((d) => d.nueva === d.repetida, { path: ['repetida'], message: 'No coincide con la nueva' });
type Values = z.infer<typeof schema>;

/** Cambio de la contraseña propia */
export default function CambiarContrasena({ onClose }: { onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema) });
  const cambio = useMutation({
    mutationFn: ({ actual, nueva }: Values) => api.patch('/auth/password', { actual, nueva }),
    onMutate: () => setError(null),
    onError: (err) => setError(mensajeError(err, 'No se pudo cambiar la contraseña.')),
  });

  return (
    <Ventana titulo="Cambiar contraseña" onClose={onClose}>
      {cambio.isSuccess ? (
        <>
          <p role="status">Contraseña cambiada. Usala la próxima vez que inicies sesión.</p>
          <button type="button" autoFocus onClick={onClose} className={cn(cls.btn, cls.btnMd, cls.btnPrimary, 'mt-7 w-full sm:w-auto')}>Listo</button>
        </>
      ) : (
        <form onSubmit={handleSubmit((v) => cambio.mutate(v))} noValidate>
          <div className="grid gap-4">
            <CampoContrasena label="Contraseña actual *" autoComplete="current-password" error={errors.actual?.message} {...register('actual')} />
            <CampoContrasena label="Contraseña nueva *" autoComplete="new-password" error={errors.nueva?.message} {...register('nueva')} />
            <CampoContrasena label="Repetir la nueva *" autoComplete="new-password" error={errors.repetida?.message} {...register('repetida')} />
          </div>
          <PieFormulario onClose={onClose} guardando={cambio.isPending} error={error} texto="Cambiar contraseña" />
        </form>
      )}
    </Ventana>
  );
}
