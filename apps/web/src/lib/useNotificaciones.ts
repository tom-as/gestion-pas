import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export type NotifSeverity = 'alert' | 'warn' | 'info';

export interface NotifItem {
  id:       string;
  title:    string;
  sub:      string;
  href:     string;
  severity: NotifSeverity;
  leida?:   boolean;
}

interface NotificacionApi {
  id: string;
  tipo: string;
  titulo: string;
  subtitulo: string | null;
  href: string;
  leida: boolean;
  creadaEn: string;
}

interface VencResp {
  total: number;
  cuotas: { id: string; importe: number; fechaVencimiento: string; poliza: { asegurado?: string | null } }[];
}
interface IncompletosResp { total: number }

const STALE = 60 * 1000;

const TIPO_SEV: Record<string, NotifSeverity> = {
  comentario_reclamo:   'info',
  estado_reclamo:       'warn',
  comentario_siniestro: 'info',
  estado_siniestro:     'alert',
  cuota_por_vencer:     'warn',
  cuota_impaga:         'alert',
  fin_gracia:           'alert',
  poliza_por_vencer:    'warn',
  poliza_vencida:       'alert',
};

export function useNotificaciones() {
  const qc = useQueryClient();
  // el asegurado no tiene reportes
  const { isAsegurado } = useAuth();

  const notifQuery = useQuery<NotificacionApi[]>({
    queryKey: ['notificaciones', 'no-leidas'],
    queryFn: () => api.get('/notificaciones/no-leidas').then((r) => r.data),
    staleTime: STALE,
    refetchInterval: 30_000, // cada 30 segundos
  });

  const vencimientos = useQuery<VencResp>({
    queryKey: ['notif', 'vencimientos'],
    queryFn: () => api.get('/reportes/vencimientos-proximos?dias=7').then((r) => r.data),
    staleTime: STALE,
    enabled: !isAsegurado,
  });
  const incompletos = useQuery<IncompletosResp>({
    queryKey: ['notif', 'incompletos'],
    queryFn: () => api.get('/reportes/datos-incompletos').then((r) => r.data),
    staleTime: STALE,
    enabled: !isAsegurado,
  });

  const items: NotifItem[] = [];

  // avisos de la base
  for (const n of notifQuery.data ?? []) {
    items.push({
      id:       n.id,
      title:    n.titulo,
      sub:      n.subtitulo ?? '',
      href:     n.href,
      severity: TIPO_SEV[n.tipo] ?? 'info',
      leida:    n.leida,
    });
  }

  // vencimientos
  if ((vencimientos.data?.total ?? 0) > 0) {
    const n = vencimientos.data!.total;
    items.push({
      id: 'vencimientos',
      title: `${n} cuota${n > 1 ? 's' : ''} vence${n > 1 ? 'n' : ''} en 7 días`,
      sub: vencimientos.data!.cuotas[0]?.poliza?.asegurado ?? 'Ver vencimientos',
      href: '/reportes',
      severity: 'warn',
    });
  }

  // bienes incompletos
  if ((incompletos.data?.total ?? 0) > 0) {
    items.push({
      id: 'incompletos',
      title: `${incompletos.data!.total} bien${incompletos.data!.total > 1 ? 'es' : ''} con datos incompletos`,
      sub: 'Completar información',
      href: '/bienes?ver=incompletos',
      severity: 'info',
    });
  }

  const hasUnread = (notifQuery.data?.length ?? 0) > 0;

  const marcarUna = useMutation({
    mutationFn: (id: string) => api.patch(`/notificaciones/${id}/leer`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notificaciones'] }),
  });

  function markAsRead() {
    if ((notifQuery.data?.length ?? 0) > 0) {
      api.patch('/notificaciones/leer-todas')
        .then(() => qc.invalidateQueries({ queryKey: ['notificaciones'] }))
        .catch(() => { /* se reintenta la proxima */ });
    }
  }

  const isLoading = notifQuery.isLoading || vencimientos.isLoading || incompletos.isLoading;

  return { items, hasUnread, markAsRead, markOneAsRead: marcarUna.mutate, isLoading };
}
