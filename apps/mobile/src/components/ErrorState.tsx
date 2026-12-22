import React from 'react';
import { StyleSheet, View } from 'react-native';
import Texto from './Texto';
import { colors } from '../theme/tokens';

export default function ErrorState({ message = 'Ocurrió un error.' }: { message?: string }) {
  return <View style={styles.contenedor} accessibilityRole="alert"><Texto variante="alerta" style={styles.texto}>{message}</Texto></View>;
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: colors.fondo, alignItems: 'center', justifyContent: 'center', padding: 24 },
  texto: { fontSize: 16, lineHeight: 23, textAlign: 'center' },
});
