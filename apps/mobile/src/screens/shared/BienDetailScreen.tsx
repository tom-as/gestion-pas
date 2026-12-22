import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { TipoBien } from '@gestion-pas/types';
import api from '../../lib/api';
import { etiqueta, nombreBien } from '../../lib/etiquetas';
import { formatDate, formatImporte } from '../../lib/format';
import { useTramitesDelBien } from '../../hooks/useRelacionados';
import Datos, { type Dato } from '../../components/Datos';
import DibujoVehiculo from '../../components/DibujoVehiculo';
import Enlace from '../../components/Enlace';
import ErrorState from '../../components/ErrorState';
import { EstadoTexto } from '../../components/Estado';
import { Fila } from '../../components/Lista';
import LoadingState from '../../components/LoadingState';
import Pantalla, { Banda, Bloque } from '../../components/Pantalla';
import Texto from '../../components/Texto';

export default function BienDetailScreen({ route, navigation }: any) {
  const { bienId } = route.params;
  const { width } = useWindowDimensions();
  const { data: bien, isLoading } = useQuery<any>({
    queryKey: ['bien', bienId],
    queryFn: () => api.get(`/bienes/${bienId}`).then((r) => r.data),
  });
  const { polizas, siniestros } = useTramitesDelBien(bienId);

  if (isLoading) return <LoadingState />;
  if (!bien) return <ErrorState message="No se pudo cargar el bien." />;

  const esAuto = bien.tipo === TipoBien.AUTOMOTOR;
  const suma: Dato = ['Suma asegurada', bien.sumaAsegurada !== null ? formatImporte(bien.sumaAsegurada) : null];

  return (
    <Pantalla>
      <Bloque>
        <Texto variante="titulo">{nombreBien(bien)}</Texto>
        <Texto style={styles.bajada}>
          {bien.patente ? `${bien.patente}, de ` : 'De '}
          <Enlace onPress={() => navigation.push('AseguradoDetail', { aseguradoId: bien.asegurado.id })}>{bien.asegurado.nombre}</Enlace>
        </Texto>
        {esAuto ? (
          <View style={styles.vehiculo}>
            <DibujoVehiculo modelo={bien.modelo} sinDatos={!bien.marca && !bien.modelo} ancho={Math.min(150, width * 0.37)} />
            <View style={styles.crece}>
              <Datos columnas={1} items={[
                suma,
                ['Versión', bien.version],
                ['Año', bien.anioFabricacion && String(bien.anioFabricacion)],
                ['Uso', bien.uso && etiqueta(bien.uso)],
                ['GNC', bien.tieneGnc === null ? null : bien.tieneGnc ? 'Sí' : 'No'],
              ]} />
            </View>
          </View>
        ) : <Datos columnas={1} items={[suma]} />}
      </Bloque>

      <Banda final>
        <Texto variante="subtitulo" style={styles.subtitulo}>Pólizas</Texto>
        {polizas?.length === 0 && <Texto variante="mut">Este bien no tiene pólizas.</Texto>}
        {polizas?.map((p) => (
          <Fila key={p.id} titulo={p.numeroPoliza} detalle={`${p.compania?.nombre}, hasta el ${formatDate(p.vigenciaFin)}`} derecha={<EstadoTexto valor={p.estado} />}
            onPress={() => navigation.push('PolizaDetail', { polizaId: p.id })} />
        ))}
        <Texto variante="subtitulo" style={[styles.subtitulo, styles.siguiente]}>Siniestros</Texto>
        {siniestros?.length === 0 && <Texto variante="mut">Sin siniestros registrados.</Texto>}
        {siniestros?.map((s) => (
          <Fila key={s.id} titulo={etiqueta(s.tipo)} detalle={formatDate(s.fechaOcurrencia)} derecha={<EstadoTexto valor={s.estado} />}
            onPress={() => navigation.push('SiniestroDetail', { siniestroId: s.id })} />
        ))}
      </Banda>
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  bajada: { marginTop: 4, marginBottom: 22 },
  vehiculo: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  crece: { flex: 1 },
  subtitulo: { marginBottom: 12 },
  siguiente: { marginTop: 32 },
});
