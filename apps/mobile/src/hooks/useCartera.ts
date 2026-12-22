import { useQuery } from '@tanstack/react-query';
import { UserRole } from '@gestion-pas/types';
import api from '../lib/api';
import { useAuth } from './useAuth';
import type { Opcion } from '../components/Formulario';

const aOpciones = (lista?: any[]): Opcion[] => (lista ?? []).map((x) => ({ id: x.id, texto: x.nombre }));

/**
 * Asegurados, productores y compañías para elegir en un formulario de alta.
 * El productor y el asegurado quedan fijos en los perfiles que solo trabajan con lo propio.
 */
export function useCartera() {
  const { user } = useAuth();
  const esAsegurado = user?.perfil === UserRole.ASEGURADO;
  const esOrganizador = user?.perfil === UserRole.ORGANIZADOR;

  const asegurados = useQuery<any[]>({ queryKey: ['asegurados'], queryFn: () => api.get('/asegurados').then((r) => r.data), enabled: !esAsegurado });
  const productores = useQuery<any[]>({ queryKey: ['productores'], queryFn: () => api.get('/productores').then((r) => r.data), enabled: esOrganizador });
  const companias = useQuery<any[]>({ queryKey: ['companias'], queryFn: () => api.get('/companias').then((r) => r.data) });
  // El asegurado carga sus trámites a nombre de su propio productor
  const propio = useQuery<any>({
    queryKey: ['asegurado', user?.aseguradoId],
    queryFn: () => api.get(`/asegurados/${user?.aseguradoId}`).then((r) => r.data),
    enabled: esAsegurado && !!user?.aseguradoId,
  });

  return {
    esAsegurado,
    esOrganizador,
    cargando: asegurados.isLoading || productores.isLoading || companias.isLoading || propio.isLoading,
    asegurados: aOpciones(asegurados.data),
    productores: aOpciones(productores.data),
    companias: aOpciones(companias.data),
    aseguradoFijo: esAsegurado ? user?.aseguradoId ?? undefined : undefined,
    productorFijo: (esAsegurado ? propio.data?.productor?.id : user?.productorId) ?? undefined as string | undefined,
    productorDe: (aseguradoId: string): string | undefined => asegurados.data?.find((a) => a.id === aseguradoId)?.productor?.id,
  };
}

/** Bienes de un asegurado, para elegir */
export function useBienes(aseguradoId?: string) {
  return useQuery<any[]>({
    queryKey: ['bienes', aseguradoId],
    queryFn: () => api.get(`/bienes/asegurado/${aseguradoId}`).then((r) => r.data),
    enabled: !!aseguradoId,
  });
}
