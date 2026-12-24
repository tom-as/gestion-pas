import React, { useState } from 'react';
import { Alert, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EntidadDocumento, EstadoSiniestro, TipoBien, UserRole } from '@gestion-pas/types';
import api from '../../lib/api';
import { useAuthContext } from '../../context/AuthContext';
import { usePolizasDelSiniestro } from '../../hooks/useRelacionados';
import { descripcionBien, etiqueta, nombreBien } from '../../lib/etiquetas';
import { formatDate } from '../../lib/format';
import { nombreZona } from '../../lib/zonas';
import AdjuntosSection from '../../components/AdjuntosSection';
import CommentThread from '../../components/CommentThread';
import Datos, { type Dato } from '../../components/Datos';
import DibujoVehiculo from '../../components/DibujoVehiculo';
import Enlace from '../../components/Enlace';
import ErrorState from '../../components/ErrorState';
import { PasosDetalle } from '../../components/Estado';
import { Campo, Entrada } from '../../components/Formulario';
import GestionEstadoCard, { AccionEstado } from '../../components/GestionEstadoCard';
import LoadingState from '../../components/LoadingState';
import Pantalla, { Banda, Bloque } from '../../components/Pantalla';
import Texto from '../../components/Texto';
import { colors } from '../../theme/tokens';

/** Transiciones disponibles desde cada estado (mismas que en la web) */
const ACCIONES: Partial<Record<EstadoSiniestro, AccionEstado<EstadoSiniestro>[]>> = {
  [EstadoSiniestro.ABIERTO]: [
    { label: 'Pasar a en gestión', estado: EstadoSiniestro.EN_GESTION, variante: 'primario' },
  ],
  [EstadoSiniestro.EN_GESTION]: [
    {
      label: 'Marcar como resuelto',
      estado: EstadoSiniestro.RESUELTO,
      variante: 'primario',
      confirmacion: 'El siniestro quedará resuelto y se avisará al asegurado.',
    },
    {
      label: 'Rechazar',
      estado: EstadoSiniestro.RECHAZADO,
      variante: 'peligro',
      confirmacion: 'El siniestro quedará rechazado y se avisará al asegurado.',
    },
  ],
};

export default function SiniestroDetailScreen({ route, navigation }: any) {
  const { siniestroId } = route.params;
  const { user } = useAuthContext();
  const qc = useQueryClient();
  const { width } = useWindowDimensions();
  const [numDenuncia, setNumDenuncia] = useState('');

  const { data: s, isLoading } = useQuery<any>({
    queryKey: ['siniestro', siniestroId],
    queryFn: () => api.get(`/siniestros/${siniestroId}`).then((r) => r.data),
  });

  const cambiarEstado = useMutation({
    mutationFn: (estado: EstadoSiniestro) =>
      api.patch(`/siniestros/${siniestroId}/estado`, {
        estado,
        // El rechazo no modifica el número de denuncia (igual que en la web)
        numeroDenunciaCompania:
          estado !== EstadoSiniestro.RECHAZADO && numDenuncia.trim() ? numDenuncia.trim() : undefined,
      }),
    onSuccess: () => {
      setNumDenuncia('');
      qc.invalidateQueries({ queryKey: ['siniestro', siniestroId] });
      qc.invalidateQueries({ queryKey: ['siniestros'] });
      qc.invalidateQueries({ queryKey: ['r-siniestros-abiertos'] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message;
      Alert.alert('No se pudo cambiar el estado', typeof msg === 'string' ? msg : 'Revisá la conexión e intentá de nuevo.');
    },
  });

  const polizas = usePolizasDelSiniestro(s);

  if (isLoading) return <LoadingState />;
  if (!s) return <ErrorState message="No se pudo cargar el siniestro." />;

  const esAuto = s.bien?.tipo === TipoBien.AUTOMOTOR;
  const zonas: string[] = s.zonasAfectadas ?? [];
  const abrirAsegurado = () => navigation.push('AseguradoDetail', { aseguradoId: s.asegurado.id });
  const abrirPoliza = (p: any) => () => navigation.push('PolizaDetail', { polizaId: p.id });
  const hora = s.horaOcurrencia ? `, ${s.horaOcurrencia.slice(0, 5)} h` : '';
  const datos: Dato[] = [
    ['Compañía', s.compania?.nombre],
    ['Denuncia', s.numeroDenunciaCompania],
    ['Productor', s.productor?.nombre],
  ];

  return (
    <Pantalla>
      <Bloque>
        <Texto variante="titulo">{nombreBien(s.bien)}</Texto>
        <Texto style={styles.bajada}>{s.bien?.patente ? `${s.bien.patente}, de` : 'De'} <Enlace onPress={abrirAsegurado}>{s.asegurado?.nombre}</Enlace></Texto>
        {esAuto ? (
          <View style={styles.vehiculo}>
            <DibujoVehiculo modelo={s.bien.modelo} sinDatos={!s.bien.marca && !s.bien.modelo && zonas.length === 0} zonas={zonas} ancho={Math.min(150, width * 0.37)} />
            <View style={styles.alLado}>
              <View>
                <Texto variante="mut">{zonas.length > 1 ? 'Zonas afectadas' : 'Zona afectada'}</Texto>
                {zonas.length > 0
                  ? <Texto variante="alerta" style={styles.zonas}>{zonas.map((z, i) => (i ? nombreZona(z).toLowerCase() : nombreZona(z))).join(', ')}</Texto>
                  : <Texto variante="negrita">Sin marcar</Texto>}
              </View>
              <Datos columnas={1} items={datos} />
            </View>
          </View>
        ) : <Datos items={datos} />}
      </Bloque>

      <Banda>
        <Texto variante="subtitulo">{etiqueta(s.tipo)}, {formatDate(s.fechaOcurrencia)}{hora}</Texto>
        {s.lugarOcurrencia ? <Texto variante="mut">{s.lugarOcurrencia}</Texto> : null}
        <View style={styles.pasos}><PasosDetalle estado={s.estado} /></View>

        {user?.perfil !== UserRole.ASEGURADO && (
          <GestionEstadoCard
            acciones={ACCIONES[s.estado as EstadoSiniestro] ?? []}
            onCambiar={(estado) => cambiarEstado.mutate(estado)}
            isPending={cambiarEstado.isPending}
          >
            <Campo label="Número de denuncia en la compañía">
              <Entrada accessibilityLabel="Número de denuncia en la compañía" maxLength={100} value={numDenuncia} onChangeText={setNumDenuncia}
                placeholder={s.numeroDenunciaCompania ?? ''} autoCapitalize="characters" />
            </Campo>
          </GestionEstadoCard>
        )}

        <View style={styles.relacionados}>
          <Datos columnas={1} items={[
            ['Bien', descripcionBien(s.bien), () => navigation.push('BienDetail', { bienId: s.bien.id })],
            ...(polizas?.length ? polizas.map((p, i): Dato => [i ? `Póliza ${i + 1}` : 'Póliza', p.numeroPoliza, abrirPoliza(p)])
              : [['Póliza', polizas ? 'Ninguna vigente en esa fecha' : 'Cargando…'] as Dato]),
          ]} />
        </View>

        <Texto variante="subtitulo" style={styles.subtitulo}>Relato</Texto>
        <Texto>{s.relato || 'Sin relato.'}</Texto>
        <Texto variante="subtitulo" style={styles.subtitulo}>Datos de terceros</Texto>
        <Texto>{s.datosTerceros || 'Sin terceros registrados.'}</Texto>
      </Banda>

      <Bloque style={styles.adjuntos}><AdjuntosSection entidad={EntidadDocumento.SINIESTRO} entidadId={siniestroId} /></Bloque>
      <Banda final><CommentThread entidad="siniestros" entidadId={siniestroId} /></Banda>
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  bajada: { marginTop: 4, marginBottom: 22 },
  vehiculo: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  alLado: { flex: 1, gap: 18 },
  zonas: { fontSize: 16, lineHeight: 22, color: colors.alerta },
  relacionados: { marginTop: 26 },
  pasos: { marginTop: 18 },
  subtitulo: { marginTop: 30, marginBottom: 6 },
  adjuntos: { paddingTop: 28 },
});
