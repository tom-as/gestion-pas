import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNetworkStatus } from '../lib/useNetworkStatus';
import Texto from './Texto';
import { colors } from '../theme/tokens';

/** Franja superior mientras no hay conexión. Desaparece sola al recuperar la red. */
export default function OfflineBanner() {
  const { isOnline } = useNetworkStatus();
  if (isOnline) return null;
  return (
    <SafeAreaView edges={['top']} style={styles.franja}>
      <Texto variante="negrita" style={styles.texto}>Sin conexión: se muestran los datos guardados</Texto>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  franja: { backgroundColor: colors.ink, paddingHorizontal: 16, paddingBottom: 8 },
  texto: { color: colors.sobreInk, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 8 },
});
