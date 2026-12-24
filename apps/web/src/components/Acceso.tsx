import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { UserRole, UserStatus } from '@gestion-pas/types';
import api from '@/lib/api';
import { mensajeError } from '@/lib/errores';
import type { UsuarioAcceso } from '@/lib/useUsuarios';
import { formatDate } from '@/lib/format';
import { cn, cls } from '@/lib/cn';
import { Campo, PieFormulario } from './Campo';
import CampoContrasena from './CampoContrasena';
import { Datos } from './Pagina';
import Ventana from './Ventana';

interface Persona { id: string; nombre: string; email: string | null }
type Perfil = UserRole.PRODUCTOR | UserRole.ASEGURADO;

const contrasena = z.string().min(6, 'Mínimo 6 caracteres').max(72, 'Máximo 72 caracteres');
const altaSchema = z.object({ identificadorAcceso: z.string().trim().email('Email inválido'), password: contrasena });
const claveSchema = z.object({ nueva: contrasena });
type AltaValues = z.infer<typeof altaSchema>;
type ClaveValues = z.infer<typeof claveSchema>;

/** Estado del acceso de una persona; abre la ventana para darlo o administrarlo */
export default function Acceso({ persona, perfil, usuario }: { persona: Persona; perfil: Perfil; usuario?: UsuarioAcceso }) {
  const [abierta, setAbierta] = useState(false);
  const inactivo = usuario?.estado === UserStatus.INACTIVO;
  const texto = !usuario ? 'Dar acceso' : inactivo ? 'Desactivado' : 'Activo';
  return (
    <>
      <button type="button" onClick={() => setAbierta(true)} aria-label={`${texto}: acceso de ${persona.nombre}`}
        className={cn('enlace', inactivo && 'text-alerta')}>{texto}</button>
      {/* Fuera de la tabla, para que la ventana no herede sus estilos */}
      {abierta && createPortal(usuario
        ? <Administrar persona={persona} usuario={usuario} onClose={() => setAbierta(false)} />
        : <DarAcceso persona={persona} perfil={perfil} onClose={() => setAbierta(false)} />, document.body)}
    </>
  );
}

function DarAcceso({ persona, perfil, onClose }: { persona: Persona; perfil: Perfil; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors } } = useForm<AltaValues>({
    resolver: zodResolver(altaSchema),
    defaultValues: { identificadorAcceso: persona.email ?? '', password: '' },
  });
  const alta = useMutation({
    mutationFn: (d: AltaValues) => api.post('/auth/users', { ...d, perfil, entidadId: persona.id }),
    onMutate: () => setError(null),
    // La ventana sigue abierta: al recargarse los usuarios muestra el acceso creado
    onError: (err) => setError(mensajeError(err, 'No se pudo crear el usuario.')),
  });

  return (
    <Ventana titulo="Dar acceso" onClose={onClose}>
      <p className="mb-5"><strong>{persona.nombre}</strong> va a poder entrar a la web y a la app. Pasale el email y la contraseña provisoria; después puede cambiarla.</p>
      <form onSubmit={handleSubmit((d) => alta.mutate(d))} noValidate>
        <div className="grid gap-4">
          <Campo label="Email para entrar *" error={errors.identificadorAcceso?.message}>
            <input type="email" autoComplete="off" className={cn(cls.input, errors.identificadorAcceso && cls.inputError)} maxLength={200} {...register('identificadorAcceso')} />
          </Campo>
          <CampoContrasena label="Contraseña provisoria *" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
        </div>
        <PieFormulario onClose={onClose} guardando={alta.isPending} error={error} texto="Dar acceso" />
      </form>
    </Ventana>
  );
}

function Administrar({ persona, usuario, onClose }: { persona: Persona; usuario: UsuarioAcceso; onClose: () => void }) {
  const activo = usuario.estado === UserStatus.ACTIVO;
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ClaveValues>({ resolver: zodResolver(claveSchema) });
  const alFallar = (porDefecto: string) => (err: unknown) => setError(mensajeError(err, porDefecto));

  const estado = useMutation({
    mutationFn: () => api.patch(`/auth/users/${usuario.id}/status`, { estado: activo ? UserStatus.INACTIVO : UserStatus.ACTIVO }),
    onMutate: () => setError(null),
    onError: alFallar('No se pudo cambiar el acceso.'),
  });
  const clave = useMutation({
    mutationFn: (d: ClaveValues) => api.patch(`/auth/users/${usuario.id}/password`, d),
    onMutate: () => setError(null),
    onSuccess: () => reset({ nueva: '' }),
    onError: alFallar('No se pudo restablecer la contraseña.'),
  });

  return (
    <Ventana titulo={`Acceso de ${persona.nombre}`} onClose={onClose}>
      <Datos className="mb-5" items={[['Email para entrar', usuario.identificadorAcceso]]} />
      <Datos items={[
        ['Acceso', <span key="e" className={cn(!activo && 'text-alerta')}>{activo ? 'Activo' : 'Desactivado'}</span>],
        ['Último ingreso', usuario.ultimaSesion ? formatDate(new Date(usuario.ultimaSesion)) : 'Todavía no entró'],
      ]} />

      <form onSubmit={handleSubmit((d) => clave.mutate(d))} noValidate className="mt-7 border-t border-linea pt-6">
        <CampoContrasena label="Nueva contraseña provisoria" autoComplete="new-password" error={errors.nueva?.message} {...register('nueva')} />
        <button type="submit" disabled={clave.isPending} className={cn(cls.btn, cls.btnMd, cls.btnPrimary, 'mt-4 w-full sm:w-auto')}>
          {clave.isPending ? 'Guardando…' : 'Restablecer contraseña'}
        </button>
        <p role="status" className="mt-3">{clave.isSuccess && 'Contraseña restablecida. Pasásela para que pueda entrar.'}</p>
      </form>

      {error && <p role="alert" className={cn(cls.aviso, 'mt-3')}>{error}</p>}
      <div className="mt-3 border-t border-linea pt-4">
        <button type="button" disabled={estado.isPending} onClick={() => estado.mutate()} className="enlace min-h-11">
          {activo ? 'Desactivar acceso' : 'Reactivar acceso'}
        </button>
        <p className="text-mut">{activo ? 'Deja de poder entrar. Sus datos no se borran.' : 'Vuelve a entrar con la misma contraseña.'}</p>
      </div>
    </Ventana>
  );
}
