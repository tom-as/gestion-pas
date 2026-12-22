import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { UserRole } from '@gestion-pas/types';
import api from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import { etiqueta } from '../../lib/etiquetas';
import ErrorState from '../../components/ErrorState';
import PantallaLista, { Fila } from '../../components/Lista';
import LoadingState from '../../components/LoadingState';
import Texto from '../../components/Texto';

function useListado(recurso: 'productores' | 'companias') {
  const { user } = useAuth();
  const autorizado = user?.perfil === UserRole.ORGANIZADOR;
  const consulta = useQuery<any[]>({ queryKey: [recurso], queryFn: () => api.get(`/${recurso}`).then((r) => r.data), enabled: autorizado });
  return { ...consulta, autorizado };
}

export function ProductoresScreen() {
  const { data, isLoading, isRefetching, refetch, autorizado } = useListado('productores');
  if (!autorizado) return <ErrorState message="Acceso no autorizado." />;
  if (isLoading) return <LoadingState />;
  if (!data) return <ErrorState message="No se pudieron cargar los productores." />;
  return (
    <PantallaLista titulo="Productores" datos={data} refrescar={refetch} refrescando={isRefetching} vacio="No hay productores registrados."
      fila={(p) => <Fila titulo={p.nombre} detalle={p.dniCuil} derecha={<Texto variante={p.estado === 'activo' ? 'negrita' : 'mut'}>{etiqueta(p.estado)}</Texto>} />} />
  );
}

export function CompaniasScreen() {
  const { data, isLoading, isRefetching, refetch, autorizado } = useListado('companias');
  if (!autorizado) return <ErrorState message="Acceso no autorizado." />;
  if (isLoading) return <LoadingState />;
  if (!data) return <ErrorState message="No se pudieron cargar las compañías." />;
  return (
    <PantallaLista titulo="Compañías" datos={data} refrescar={refetch} refrescando={isRefetching} vacio="No hay compañías registradas."
      fila={(c) => (
        <Fila titulo={c.nombre} detalle={`Notifica por: ${etiqueta(c.mecanismoNotificacion)}`}
          derecha={<><Texto variante="negrita">{c.periodoDGraciaDias != null ? `${c.periodoDGraciaDias} días` : 'Sin definir'}</Texto><Texto variante="mut">de gracia</Texto></>} />
      )} />
  );
}
