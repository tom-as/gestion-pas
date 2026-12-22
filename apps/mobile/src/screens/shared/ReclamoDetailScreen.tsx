import React from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EntidadDocumento, EstadoReclamo, UserRole } from '@gestion-pas/types';
import api from '../../lib/api';
import { useAuthContext } from '../../context/AuthContext';
import { etiqueta } from '../../lib/etiquetas';
import { formatDate } from '../../lib/format';
import AdjuntosSection from '../../components/AdjuntosSection';
import CommentThread from '../../components/CommentThread';
import Datos from '../../components/Datos';
import Enlace from '../../components/Enlace';
import ErrorState from '../../components/ErrorState';
import { PasosDetalle } from '../../components/Estado';
import GestionEstadoCard, { AccionEstado } from '../../components/GestionEstadoCard';
import LoadingState from '../../components/LoadingState';
import Pantalla, { Banda, Bloque } from '../../components/Pantalla';
import Texto from '../../components/Texto';

/** Transiciones disponibles desde cada estado (mismas que en la web) */
const ACCIONES: Partial<Record<EstadoReclamo, AccionEstado<EstadoReclamo>[]>> = {
  [EstadoReclamo.ABIERTO]: [
    { label: 'Tomar en gestión', estado: EstadoReclamo.EN_GESTION, variante: 'primario' },
  ],
  [EstadoReclamo.EN_GESTION]: [
    {
      label: 'Marcar como resuelto',
      estado: EstadoReclamo.RESUELTO,
      variante: 'primario',
      confirmacion: 'El reclamo quedará resuelto y se avisará al asegurado.',
    },
  ],
};

export default function ReclamoDetailScreen({ route, navigation }: any) {
  const { reclamoId } = route.params;
  const { user } = useAuthContext();
  const qc = useQueryClient();

  const { data: r, isLoading } = useQuery<any>({
    queryKey: ['reclamo', reclamoId],
    queryFn: () => api.get(`/reclamos/${reclamoId}`).then((res) => res.data),
  });

  const cambiarEstado = useMutation({
    mutationFn: (estado: EstadoReclamo) => api.patch(`/reclamos/${reclamoId}/estado`, { estado }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reclamo', reclamoId] });
      qc.invalidateQueries({ queryKey: ['reclamos'] });
      qc.invalidateQueries({ queryKey: ['r-reclamos-abiertos'] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message;
      Alert.alert('No se pudo cambiar el estado', typeof msg === 'string' ? msg : 'Revisá la conexión e intentá de nuevo.');
    },
  });

  if (isLoading) return <LoadingState />;
  if (!r) return <ErrorState message="No se pudo cargar el reclamo." />;

  return (
    <Pantalla>
      <Bloque>
        <Texto variante="titulo">{etiqueta(r.tipo)}</Texto>
        <Texto style={styles.bajada}>De <Enlace onPress={() => navigation.push('AseguradoDetail', { aseguradoId: r.asegurado.id })}>{r.asegurado?.nombre}</Enlace>, abierto el {formatDate(r.fechaApertura)}</Texto>
        <PasosDetalle estado={r.estado} />
        {user?.perfil !== UserRole.ASEGURADO && (
          <GestionEstadoCard
            acciones={ACCIONES[r.estado as EstadoReclamo] ?? []}
            onCambiar={(estado) => cambiarEstado.mutate(estado)}
            isPending={cambiarEstado.isPending}
          />
        )}
      </Bloque>

      <Banda>
        <Texto variante="subtitulo" style={styles.subtitulo}>Descripción</Texto>
        <Texto>{r.descripcion || 'Sin descripción.'}</Texto>
        <View style={styles.separacion} />
        <Datos items={[['Productor', r.productor?.nombre], ['Compañía', r.compania?.nombre]]} />
      </Banda>

      <Bloque style={styles.adjuntos}><AdjuntosSection entidad={EntidadDocumento.RECLAMO} entidadId={reclamoId} /></Bloque>
      <Banda final><CommentThread entidad="reclamos" entidadId={reclamoId} /></Banda>
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  bajada: { marginTop: 4, marginBottom: 24 },
  subtitulo: { marginBottom: 6 },
  separacion: { height: 24 },
  adjuntos: { paddingTop: 28 },
});
