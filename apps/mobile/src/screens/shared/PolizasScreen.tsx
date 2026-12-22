import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { EstadoPoliza, UserRole } from '@gestion-pas/types';
import api from '../../lib/api';
import { nombreBien } from '../../lib/etiquetas';
import { diasHasta } from '../../lib/fechas';
import { formatDate, formatImporte } from '../../lib/format';
import { useAuth } from '../../hooks/useAuth';
import ErrorState from '../../components/ErrorState';
import { EstadoTexto } from '../../components/Estado';
import FiltroAsegurado from '../../components/FiltroAsegurado';
import { Entrada } from '../../components/Formulario';
import PantallaLista, { Fila } from '../../components/Lista';
import LoadingState from '../../components/LoadingState';
import Texto from '../../components/Texto';

/** Estado, o la fecha de fin si la vigencia termina dentro de un mes */
function Situacion({ poliza }: { poliza: any }) {
  const dias = diasHasta(poliza.vigenciaFin);
  if (poliza.estado === EstadoPoliza.ACTIVA && dias <= 30) {
    return <Texto variante="alerta">Vence {formatDate(poliza.vigenciaFin).slice(0, 5)}</Texto>;
  }
  return <EstadoTexto valor={poliza.estado} />;
}

export default function PolizasScreen({ navigation, route }: any) {
  const { user } = useAuth();
  const esAsegurado = user?.perfil === UserRole.ASEGURADO;
  const aseguradoId: string | undefined = route.params?.aseguradoId;
  const [busqueda, setBusqueda] = useState('');

  const { data, isLoading, isRefetching, refetch } = useQuery<any[]>({
    queryKey: ['polizas'],
    queryFn: () => api.get('/polizas').then((r) => r.data),
  });

  if (isLoading) return <LoadingState />;
  if (!data) return <ErrorState message="No se pudieron cargar las pólizas." />;

  const propias = aseguradoId ? data.filter((p) => p.asegurado?.id === aseguradoId) : data;
  const q = busqueda.trim().toLowerCase();
  const polizas = propias.filter((p) => !q || [p.numeroPoliza, p.asegurado?.nombre].some((t) => t?.toLowerCase().includes(q)));

  return (
    <PantallaLista
      titulo={esAsegurado ? 'Mis pólizas' : 'Pólizas'}
      bajada={aseguradoId && <FiltroAsegurado nombre={propias[0]?.asegurado?.nombre} onQuitar={() => navigation.setParams({ aseguradoId: undefined })} />}
      accion={esAsegurado ? undefined : { texto: 'Nueva póliza', onPress: () => navigation.navigate('NuevaPoliza') }}
      filtros={!esAsegurado && (
        <Entrada accessibilityLabel="Buscar póliza" placeholder="Número o asegurado" value={busqueda} onChangeText={setBusqueda}
          clearButtonMode="while-editing" returnKeyType="search" autoCorrect={false} />
      )}
      datos={polizas}
      refrescar={refetch}
      refrescando={isRefetching}
      vacio={q ? 'Ninguna póliza coincide con la búsqueda.' : 'No hay pólizas registradas.'}
      fila={(p) => (
        <Fila
          titulo={esAsegurado ? nombreBien(p.bien) : p.asegurado?.nombre}
          detalle={esAsegurado ? `${p.numeroPoliza}, ${p.compania?.nombre}` : `${nombreBien(p.bien)}, ${p.numeroPoliza}`}
          derecha={<><Texto variante="negrita">{formatImporte(p.importeCuotaVigente)}</Texto><Situacion poliza={p} /></>}
          onPress={() => navigation.navigate('PolizaDetail', { polizaId: p.id })}
        />
      )}
    />
  );
}
