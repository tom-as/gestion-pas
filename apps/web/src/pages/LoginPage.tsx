import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/context/AuthContext';
import { mensajeError } from '@/lib/errores';
import { cn, cls } from '@/lib/cn';

const schema = z.object({
  identificadorAcceso: z.string().email('Email inválido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
});
type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  const { login } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPass, setShowPass] = useState(false);
  const [showForgot, setShowForgot] = useState(false);

  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      await login(values.identificadorAcceso, values.password);
    } catch (err) {
      setServerError(mensajeError(err, '') === 'Usuario inactivo'
        ? 'Tu acceso está desactivado. Consultá con el organizador de la red.'
        : 'Credenciales inválidas. Revisá email y contraseña.');
    }
  };

  return (
    <main className="flex min-h-dvh flex-col lg:flex-row">
      <div className="flex flex-1 items-end px-6 pb-8 pt-16 lg:items-center lg:px-12 lg:py-12">
        <h1 className="text-[clamp(60px,11vw,152px)] font-black leading-[.86] tracking-[-.045em]">Gestión<br />PAS</h1>
      </div>

      <div className="flex flex-1 flex-col bg-panel px-6 py-9 lg:max-w-[520px] lg:justify-center lg:px-14">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-5">
          <h2 className="mb-1 text-[34px] font-black leading-tight">Iniciar sesión</h2>

          <div>
            <label htmlFor="email" className={cls.label}>Email</label>
            <input id="email" type="email" autoComplete="email" aria-invalid={!!errors.identificadorAcceso}
              className={cn(cls.input, errors.identificadorAcceso && cls.inputError)} {...register('identificadorAcceso')} />
            {errors.identificadorAcceso && <p className={cn(cls.error, 'mt-1')}>{errors.identificadorAcceso.message}</p>}
          </div>

          <div>
            <label htmlFor="password" className={cls.label}>Contraseña</label>
            <div className="relative">
              <input id="password" type={showPass ? 'text' : 'password'} autoComplete="current-password" aria-invalid={!!errors.password}
                className={cn(cls.input, 'pr-24', errors.password && cls.inputError)} {...register('password')} />
              <button type="button" onClick={() => setShowPass((v) => !v)} aria-pressed={showPass}
                className="absolute inset-y-0 right-1 px-3 text-[15px] font-bold">
                {showPass ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
            {errors.password && <p className={cn(cls.error, 'mt-1')}>{errors.password.message}</p>}
          </div>

          {serverError && <p role="alert" className={cls.aviso}>{serverError}</p>}

          <button type="submit" disabled={isSubmitting} className={cn(cls.btn, cls.btnMd, cls.btnPrimary, 'mt-1 w-full')}>
            {isSubmitting ? 'Ingresando…' : 'Ingresar'}
          </button>

          {/* El restablecimiento lo gestiona el organizador: no hay autoservicio */}
          <div>
            <button type="button" onClick={() => setShowForgot(true)} className="enlace min-h-11">Olvidé mi contraseña</button>
            <p role="status" className="text-mut">
              {showForgot && 'Solicitá al organizador de la red que restablezca tu contraseña.'}
            </p>
          </div>
        </form>
      </div>
    </main>
  );
}
