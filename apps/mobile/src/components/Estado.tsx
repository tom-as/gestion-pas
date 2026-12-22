import React from 'react';
import { StyleSheet, View } from 'react-native';
import { EstadoCuota, EstadoPoliza, EstadoReclamo, EstadoSiniestro } from '@gestion-pas/types';
import Texto from './Texto';
import { etiqueta } from '../lib/etiquetas';
import { colors, fuente } from '../theme/tokens';

const CON_ALERTA: string[] = [EstadoSiniestro.ABIERTO, EstadoSiniestro.RECHAZADO, EstadoPoliza.SUSPENDIDA, EstadoCuota.RECHAZADA, EstadoCuota.VENCIDA];
const PASOS: string[] = [EstadoSiniestro.ABIERTO, EstadoSiniestro.EN_GESTION, EstadoSiniestro.RESUELTO];

/** Estado escrito: rojo solo cuando necesita atención */
export function EstadoTexto({ valor }: { valor: string }) {
  return <Texto variante={CON_ALERTA.includes(valor) ? 'alerta' : 'mut'}>{etiqueta(valor)}</Texto>;
}

/** Avance del trámite en una lista: abierto, en gestión, resuelto */
export function PasosResumen({ estado }: { estado: string }) {
  const actual = PASOS.indexOf(estado);
  const abierto = estado === EstadoSiniestro.ABIERTO;
  return (
    <View style={styles.resumen}>
      <Texto variante={CON_ALERTA.includes(estado) ? 'alerta' : 'negrita'} style={styles.resumenTexto}>{etiqueta(estado)}</Texto>
      {actual >= 0 && (
        <View style={styles.barras}>
          {PASOS.map((p, i) => <View key={p} style={[styles.barra, { backgroundColor: i > actual ? colors.barraVacia : abierto ? colors.senal : colors.ink }]} />)}
        </View>
      )}
    </View>
  );
}

/** Los tres pasos con su nombre, para el detalle del trámite */
export function PasosDetalle({ estado }: { estado: EstadoSiniestro | EstadoReclamo }) {
  const actual = PASOS.indexOf(estado);
  if (actual < 0) return <Texto variante="subtitulo" style={{ color: colors.alerta }}>{etiqueta(estado)}</Texto>;
  return (
    <View style={styles.barras} accessible accessibilityLabel={`Estado: ${etiqueta(estado)}`}>
      {PASOS.map((p, i) => (
        <View key={p} style={styles.paso}>
          <View style={[styles.barraPaso, { backgroundColor: i > actual ? colors.barraVacia : i === actual && estado !== EstadoSiniestro.RESUELTO ? colors.senal : colors.ink }]} />
          <Texto variante="mut" style={i === actual && { color: colors.ink, fontFamily: fuente.negrita }}>{etiqueta(p)}</Texto>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  resumen: { width: 104 },
  resumenTexto: { fontSize: 15, lineHeight: 21, textAlign: 'right', marginBottom: 6 },
  barras: { flexDirection: 'row', gap: 5 },
  barra: { flex: 1, height: 6, borderRadius: 3 },
  paso: { flex: 1 },
  barraPaso: { height: 6, borderRadius: 3, marginBottom: 8 },
});
