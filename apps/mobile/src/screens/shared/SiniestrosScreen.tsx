import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { EstadoSiniestro, UserRole } from '@gestion-pas/types';
import api from '../../lib/api';
import { etiqueta, nombreBien } from '../../lib/etiquetas';
import { formatDate } from '../../lib/format';
import { useAuth } from '../../hooks/useAuth';
import ErrorState from '../../components/ErrorState';
import { PasosResumen } from '../../components/Estado';
import FiltroAsegurado from '../../components/FiltroAsegurado';
import { Chips } from '../../components/Formulario';
import PantallaLista, { Fila } from '../../components/Lista';
import LoadingState from '../../components/LoadingState';

type Filtro = 'todos' | EstadoSiniestro;
const FILTROS: { id: Filtro; texto: string }[] = [
  { id: 'todos', texto: 'Todos' },
  ...Object.values(EstadoSiniestro).map((e) => ({ id: e, texto: etiqueta(e) })),
];

export default function SiniestrosScreen({ navigation, route }: any) {
  const { user } = useAuth();
  const esAsegurado = user?.perfil === UserRole.ASEGURADO;
  const aseguradoId: string | undefined = route.params?.aseguradoId;
  const [filtro, setFiltro] = useState<Filtro>('todos');

  const { data, isLoading, isRefetching, refetch } = useQuery<any[]>({
    queryKey: ['siniestros'],
    queryFn: () => api.get('/siniestros').then((r) => r.data),
  });

  if (isLoading) return <LoadingState />;
  if (!data) return <ErrorState message="No se pudieron cargar los siniestros." />;

  const propios = aseguradoId ? data.filter((s) => s.asegurado?.id === aseguradoId) : data;

  return (
    <PantallaLista
      titulo={esAsegurado ? 'Mis siniestros' : 'Siniestros'}
      bajada={aseguradoId && <FiltroAsegurado nombre={propios[0]?.asegurado?.nombre} onQuitar={() => navigation.setParams({ aseguradoId: undefined })} />}
      accion={{ texto: 'Nuevo siniestro', onPress: () => navigation.navigate('NuevoSiniestro') }}
      filtros={<Chips opciones={FILTROS} value={filtro} onChange={setFiltro} />}
      datos={propios.filter((s) => filtro === 'todos' || s.estado === filtro)}
      refrescar={refetch}
      refrescando={isRefetching}
      vacio={filtro === 'todos' ? 'No hay siniestros registrados.' : 'No hay siniestros con ese estado.'}
      fila={(s) => (
        <Fila
          titulo={etiqueta(s.tipo)}
          detalle={`${esAsegurado ? nombreBien(s.bien) : s.asegurado?.nombre}, ${formatDate(s.fechaOcurrencia)}`}
          derecha={<PasosResumen estado={s.estado} />}
          onPress={() => navigation.navigate('SiniestroDetail', { siniestroId: s.id })}
        />
      )}
    />
  );
}
