import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { EstadoReclamo, UserRole } from '@gestion-pas/types';
import api from '../../lib/api';
import { etiqueta } from '../../lib/etiquetas';
import { formatDate } from '../../lib/format';
import { useAuth } from '../../hooks/useAuth';
import ErrorState from '../../components/ErrorState';
import { PasosResumen } from '../../components/Estado';
import FiltroAsegurado from '../../components/FiltroAsegurado';
import { Chips } from '../../components/Formulario';
import PantallaLista, { Fila } from '../../components/Lista';
import LoadingState from '../../components/LoadingState';

type Filtro = 'todos' | EstadoReclamo;
const FILTROS: { id: Filtro; texto: string }[] = [
  { id: 'todos', texto: 'Todos' },
  ...Object.values(EstadoReclamo).map((e) => ({ id: e, texto: etiqueta(e) })),
];

export default function ReclamosScreen({ navigation, route }: any) {
  const { user } = useAuth();
  const esAsegurado = user?.perfil === UserRole.ASEGURADO;
  const aseguradoId: string | undefined = route.params?.aseguradoId;
  const [filtro, setFiltro] = useState<Filtro>('todos');

  const { data, isLoading, isRefetching, refetch } = useQuery<any[]>({
    queryKey: ['reclamos'],
    queryFn: () => api.get('/reclamos').then((r) => r.data),
  });

  if (isLoading) return <LoadingState />;
  if (!data) return <ErrorState message="No se pudieron cargar los reclamos." />;

  const propios = aseguradoId ? data.filter((r) => r.asegurado?.id === aseguradoId) : data;

  return (
    <PantallaLista
      titulo={esAsegurado ? 'Mis reclamos' : 'Reclamos'}
      bajada={aseguradoId && <FiltroAsegurado nombre={propios[0]?.asegurado?.nombre} onQuitar={() => navigation.setParams({ aseguradoId: undefined })} />}
      accion={{ texto: 'Nuevo reclamo', onPress: () => navigation.navigate('NuevoReclamo') }}
      filtros={<Chips opciones={FILTROS} value={filtro} onChange={setFiltro} />}
      datos={propios.filter((r) => filtro === 'todos' || r.estado === filtro)}
      refrescar={refetch}
      refrescando={isRefetching}
      vacio={filtro === 'todos' ? 'No hay reclamos registrados.' : 'No hay reclamos con ese estado.'}
      fila={(r) => (
        <Fila
          titulo={etiqueta(r.tipo)}
          detalle={`${esAsegurado ? r.compania?.nombre ?? 'Sin compañía' : r.asegurado?.nombre}, ${formatDate(r.fechaApertura)}`}
          derecha={<PasosResumen estado={r.estado} />}
          onPress={() => navigation.navigate('ReclamoDetail', { reclamoId: r.id })}
        />
      )}
    />
  );
}
