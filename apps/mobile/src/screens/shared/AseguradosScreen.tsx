import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import api from '../../lib/api';
import ErrorState from '../../components/ErrorState';
import { Entrada } from '../../components/Formulario';
import PantallaLista, { Fila } from '../../components/Lista';
import LoadingState from '../../components/LoadingState';
import { colors } from '../../theme/tokens';

export default function AseguradosScreen({ navigation }: any) {
  const [busqueda, setBusqueda] = useState('');

  const { data, isLoading, isRefetching, refetch } = useQuery<any[]>({
    queryKey: ['asegurados'],
    queryFn: () => api.get('/asegurados').then((r) => r.data),
  });

  if (isLoading) return <LoadingState />;
  if (!data) return <ErrorState message="No se pudieron cargar los asegurados." />;

  const q = busqueda.trim().toLowerCase();

  return (
    <PantallaLista
      titulo="Asegurados"
      accion={{ texto: 'Nuevo asegurado', onPress: () => navigation.navigate('NuevoAsegurado') }}
      filtros={
        <Entrada accessibilityLabel="Buscar asegurado" placeholder="Nombre o DNI" value={busqueda} onChangeText={setBusqueda}
          clearButtonMode="while-editing" returnKeyType="search" autoCorrect={false} />
      }
      datos={data.filter((a) => !q || [a.nombre, a.dniCuil].some((t) => t?.toLowerCase().includes(q)))}
      refrescar={refetch}
      refrescando={isRefetching}
      vacio={q ? 'Ningún asegurado coincide con la búsqueda.' : 'No hay asegurados registrados.'}
      fila={(a) => (
        <Fila titulo={a.nombre} detalle={a.dniCuil} derecha={<Ionicons name="chevron-forward" size={20} color={colors.ink} />}
          onPress={() => navigation.navigate('AseguradoDetail', { aseguradoId: a.id })} />
      )}
    />
  );
}
