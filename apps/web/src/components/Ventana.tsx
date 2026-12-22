import { useEffect, useId, useRef } from 'react';
import { cn, cls } from '@/lib/cn';
import { IconClose } from './ui/icons';

interface Props {
  titulo: string;
  onClose: () => void;
  ancha?: boolean;
  children: React.ReactNode;
}

/** Ventana modal: centrada en escritorio, desde abajo en celular */
export default function Ventana({ titulo, onClose, ancha, children }: Props) {
  const idTitulo = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const cerrarRef = useRef(onClose);
  cerrarRef.current = onClose;

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrarRef.current();
      if (e.key !== 'Tab' || !panelRef.current) return;
      // El foco no sale de la ventana mientras está abierta
      const focos = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled), input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled)',
      );
      const primero = focos[0];
      const ultimo = focos[focos.length - 1];
      if (e.shiftKey && (document.activeElement === primero || document.activeElement === panelRef.current)) {
        e.preventDefault();
        ultimo?.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primero?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      anterior?.focus();
    };
  }, []);

  return (
    <div className={cls.overlay}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        tabIndex={-1}
        className={cn(cls.modal, ancha ? cls.modalLg : cls.modalMd, 'outline-none')}
      >
        <div className="flex items-start justify-between gap-4 px-5 pt-6 sm:px-8 sm:pt-8">
          <h2 id={idTitulo} className="text-[28px] font-black leading-tight">{titulo}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-2 -mt-1 flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-suave">
            <IconClose size={20} />
          </button>
        </div>
        <div className="px-5 pb-6 pt-5 sm:px-8 sm:pb-8">{children}</div>
      </div>
    </div>
  );
}
