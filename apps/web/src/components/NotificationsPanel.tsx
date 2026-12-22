import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotificaciones } from '@/lib/useNotificaciones';
import { IconClose } from './ui/icons';

/* Avisos calculados en el momento: no existen en la base, así que no se marcan como leídos */
const CALCULADOS = ['vencimientos', 'incompletos'];

export default function NotificationsPanel({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const { items, isLoading, markOneAsRead } = useNotificaciones();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function abrir(href: string, id: string) {
    if (!CALCULADOS.includes(id)) markOneAsRead(id);
    navigate(href);
    onClose();
  }

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <section aria-label="Notificaciones" className="panel fixed inset-x-3 top-17 z-50 sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+8px)] sm:w-96">
        <div className="flex items-center justify-between py-3 pl-6 pr-3">
          <h2 className="subtitulo">Notificaciones</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="flex size-11 items-center justify-center rounded-lg hover:bg-suave"><IconClose size={18} /></button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto pb-2">
          {isLoading && <p className="px-6 pb-5 text-mut">Cargando…</p>}
          {!isLoading && items.length === 0 && <p className="px-6 pb-5 text-mut">No hay notificaciones pendientes.</p>}
          {!isLoading && items.map((item) => (
            <button key={item.id} type="button" onClick={() => abrir(item.href, item.id)} className="block w-full border-t border-linea px-6 py-3.5 text-left hover:bg-suave">
              <span className="flex items-baseline justify-between gap-3 font-bold">
                {item.title}
                {item.leida === false && <span role="img" aria-label="Sin leer" className="size-2.5 shrink-0 rounded-full bg-senal" />}
              </span>
              <span className="text-mut">{item.sub}</span>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
