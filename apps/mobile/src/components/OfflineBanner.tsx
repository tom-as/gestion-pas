import React from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useNetworkStatus } from '../lib/useNetworkStatus';
import { colors, font, spacing } from '../theme/tokens';

/**
 * Banner persistente que aparece en la parte superior cuando no hay conexión.
 * Desaparece automáticamente al recuperar la red.
 */
export default function OfflineBanner() {
  const { isOnline } = useNetworkStatus();

  if (isOnline) return null;

  return (
    <View style={styles.banner}>
      <View style={styles.dot} />
      <Text style={styles.text}>Sin conexión — mostrando datos guardados</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: '#1a1200',
    borderBottomWidth: 1,
    borderBottomColor: '#f59e0b40',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.base,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#f59e0b',
  },
  text: {
    color: '#f59e0b',
    fontSize: font.xs,
    fontWeight: font.semibold,
    letterSpacing: 0.2,
  },
});
