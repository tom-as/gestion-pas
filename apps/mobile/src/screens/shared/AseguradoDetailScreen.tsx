import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import api from '../../lib/api';
import { nombreBien } from '../../lib/etiquetas';
import { formatDate, formatImporte } from '../../lib/format';
import { irASeccion, type Seccion } from '../../lib/secciones';
import Datos from '../../components/Datos';
import ErrorState from '../../components/ErrorState';
import { Fila } from '../../components/Lista';
import LoadingState from '../../components/LoadingState';
import Pantalla, { Banda, Bloque } from '../../components/Pantalla';
import Texto from '../../components/Texto';
import { colors } from '../../theme/tokens';

const TRAMITES: { texto: string; seccion: Seccion }[] = [
  { texto: 'Pólizas', seccion: 'polizas' },
  { texto: 'Siniestros', seccion: 'siniestros' },
  { texto: 'Reclamos', seccion: 'reclamos' },
];

export default function AseguradoDetailScreen({ route, navigation }: any) {
  const { aseguradoId } = route.params;

  const { data: asegurado, isLoading } = useQuery<any>({
    queryKey: ['asegurado', aseguradoId],
    queryFn: () => api.get(`/asegurados/${aseguradoId}`).then((r) => r.data),
  });

  if (isLoading) return <LoadingState />;
  if (!asegurado) return <ErrorState message="No se pudo cargar el asegurado." />;

  return (
    <Pantalla>
      <Bloque>
        <Texto variante="titulo">{asegurado.nombre}</Texto>
        <Texto style={styles.bajada}>DNI / CUIL {asegurado.dniCuil}</Texto>
        {TRAMITES.map((t) => (
          <Fila key={t.seccion} titulo={t.texto} onPress={() => irASeccion(t.seccion, { aseguradoId })}
            derecha={<Ionicons name="chevron-forward" size={20} color={colors.ink} />} />
        ))}
      </Bloque>
      <Banda final>
        <Texto variante="subtitulo" style={styles.subtitulo}>Bienes</Texto>
        {asegurado.bienes?.length === 0 && <Texto variante="mut">Sin bienes registrados.</Texto>}
        {asegurado.bienes?.map((b: any) => (
          <Fila key={b.id} titulo={nombreBien(b)} detalle={b.patente ?? undefined}
            derecha={b.sumaAsegurada !== null ? <Texto variante="negrita">{formatImporte(b.sumaAsegurada)}</Texto> : <Texto variante="alerta">Falta la suma</Texto>}
            onPress={() => navigation.push('BienDetail', { bienId: b.id })} />
        ))}
        <View style={styles.bloque} />
        <Texto variante="subtitulo" style={styles.subtitulo}>Datos personales</Texto>
        <Datos columnas={1} items={[['Email', asegurado.email], ['Dirección', asegurado.direccion]]} />
        <View style={styles.separacion} />
        <Datos items={[
          ['Teléfono', asegurado.telefono],
          ['Código postal', asegurado.codigoPostal],
          ['Nacimiento', formatDate(asegurado.fechaNacimiento)],
          ['Productor', asegurado.productor?.nombre],
        ]} />
      </Banda>
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  bajada: { marginTop: 4, marginBottom: 22 },
  subtitulo: { marginBottom: 16 },
  bloque: { height: 30 },
  separacion: { height: 18 },
});
