import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { cn, cls } from '@/lib/cn';

/* ── Tipos ──────────────────────────────────────────────── */
interface AutorRef {
  id: string;
  perfil: string;
  /** Puede venir del autor como identificadorAcceso o construirse del asegurado/productor */
  identificadorAcceso?: string;
}

interface Comentario {
  id: string;
  texto: string;
  creadoEn: string;
  autor: AutorRef;
}

interface Props {
  /** 'reclamos' o 'siniestros' */
  entidad: 'reclamos' | 'siniestros';
  entidadId: string;
}

/* ── Formato de hora ─────────────────────────────────────── */
function fmtFechaHora(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

/* ── Burbuja de comentario ───────────────────────────────── */
function Burbuja({ comentario, esPropio }: { comentario: Comentario; esPropio: boolean }) {
  const perfil = comentario.autor.perfil;
  const nombre =
    perfil === 'asegurado' ? 'Asegurado'
    : perfil === 'productor' ? 'Productor'
    : 'Organizador';

  return (
    <li className={cn('flex max-w-[85%] flex-col gap-1 sm:max-w-[70%]', esPropio ? 'items-end self-end' : 'items-start self-start')}>
      <span className="text-[14px] text-mut">{nombre}, {fmtFechaHora(comentario.creadoEn)}</span>
      <p className={cn('whitespace-pre-line rounded-xl px-4 py-3 [overflow-wrap:anywhere]', esPropio ? 'bg-ink text-[var(--sobre-ink)]' : 'bg-suave')}>
        {comentario.texto}
      </p>
    </li>
  );
}

/* ── Componente principal ────────────────────────────────── */
export default function CommentThread({ entidad, entidadId }: Props) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [texto, setTexto] = useState('');
  const hiloRef = useRef<HTMLUListElement>(null);

  const queryKey = ['comentarios', entidad, entidadId];

  const { data: comentarios = [], isLoading } = useQuery<Comentario[]>({
    queryKey,
    queryFn: () => api.get(`/${entidad}/${entidadId}/comentarios`).then((r) => r.data),
    refetchInterval: 15_000, // refresca cada 15s para simular "live"
  });

  // Scroll al fondo cuando llegan nuevos comentarios
  useEffect(() => {
    // Solo el hilo: la página no se mueve
    hiloRef.current?.scrollTo({ top: hiloRef.current.scrollHeight });
  }, [comentarios.length]);

  const mutation = useMutation({
    mutationFn: (t: string) =>
      api.post(`/${entidad}/${entidadId}/comentarios`, { texto: t }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey });
      setTexto('');
    },
  });

  function handleSend() {
    const trimmed = texto.trim();
    if (!trimmed || mutation.isPending) return;
    mutation.mutate(trimmed);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <section className="banda banda-final">
      <h2 className="subtitulo mb-5">Comentarios</h2>
      <div className="max-w-3xl">
        {isLoading && <p className="text-mut">Cargando…</p>}
        {!isLoading && comentarios.length === 0 && <p className="text-mut">Todavía no hay comentarios.</p>}
        <ul ref={hiloRef} className="flex max-h-[420px] flex-col gap-4 overflow-y-auto">
          {comentarios.map((c) => (
            <Burbuja key={c.id} comentario={c} esPropio={c.autor.perfil === user?.perfil} />
          ))}
        </ul>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end">
          <textarea className={cn(cls.textarea, 'flex-1')} rows={2} aria-label="Nuevo comentario" placeholder="Escribí un comentario"
            value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={handleKeyDown} maxLength={2000} disabled={mutation.isPending} />
          <button type="button" className={cn(cls.btn, cls.btnMd, cls.btnPrimary)} onClick={handleSend} disabled={!texto.trim() || mutation.isPending}>
            {mutation.isPending ? 'Enviando…' : 'Enviar'}
          </button>
        </div>
        {mutation.isError && <p role="alert" className={cn(cls.error, 'mt-2')}>No se pudo enviar el comentario. Intentá de nuevo.</p>}
      </div>
    </section>
  );
}
