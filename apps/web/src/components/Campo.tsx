import { cn, cls } from '@/lib/cn';

interface CampoProps {
  label: string;
  error?: string;
  /** Ocupa las dos columnas de la grilla del formulario */
  full?: boolean;
  children: React.ReactNode;
}

/** Campo de formulario: rótulo asociado al control y mensaje de error */
export function Campo({ label, error, full, children }: CampoProps) {
  return (
    <label className={cn('block min-w-0', full && 'sm:col-span-2')}>
      <span className={cls.label}>{label}</span>
      {children}
      {error && <span className={cn(cls.error, 'mt-1 block')}>{error}</span>}
    </label>
  );
}

interface PieProps {
  onClose: () => void;
  guardando: boolean;
  error?: string | null;
  texto?: string;
}

/** Cierre de un formulario: error del servidor y botones */
export function PieFormulario({ onClose, guardando, error, texto = 'Guardar' }: PieProps) {
  return (
    <>
      {error && <p role="alert" className={cn(cls.aviso, 'mt-5')}>{error}</p>}
      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button type="button" className={cn(cls.btn, cls.btnMd, cls.btnSecond)} onClick={onClose}>Cancelar</button>
        <button type="submit" className={cn(cls.btn, cls.btnMd, cls.btnPrimary)} disabled={guardando}>
          {guardando ? 'Guardando…' : texto}
        </button>
      </div>
    </>
  );
}
