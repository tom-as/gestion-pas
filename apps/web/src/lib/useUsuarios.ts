import { useQuery } from '@tanstack/react-query';
import type { UserStatus } from '@gestion-pas/types';
import api from './api';

export interface UsuarioAcceso {
  id: string; identificadorAcceso: string; estado: UserStatus;
  ultimaSesion: string | null; entidadId: string | null;
}

/** Usuarios de productores y asegurados. Solo los puede pedir el organizador. */
export function useUsuarios(entidadId?: string, enabled = true) {
  return useQuery<UsuarioAcceso[]>({
    queryKey: ['usuarios', entidadId ?? 'todos'],
    queryFn: () => api.get('/auth/users', { params: { entidadId } }).then((r) => r.data),
    enabled,
  });
}
