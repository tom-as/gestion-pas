import { forwardRef, useState } from 'react';
import { cn, cls } from '@/lib/cn';
import { Campo } from './Campo';

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: string; error?: string };

/** Contraseña con botón para verla mientras se escribe */
const CampoContrasena = forwardRef<HTMLInputElement, Props>(function CampoContrasena({ label, error, ...input }, ref) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Campo label={label} error={error}>
        <input ref={ref} type={visible ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false}
          className={cn(cls.input, 'pr-24', error && cls.inputError)} {...input} />
      </Campo>
      <button type="button" onClick={() => setVisible((v) => !v)} aria-pressed={visible} aria-label={`Mostrar: ${label.replace(' *', '')}`}
        className="absolute right-1 top-7 h-12 px-3 text-[15px] font-bold">
        {visible ? 'Ocultar' : 'Mostrar'}
      </button>
    </div>
  );
});
export default CampoContrasena;
