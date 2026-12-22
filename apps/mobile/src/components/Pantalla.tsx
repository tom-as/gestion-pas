import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useHeaderHeight } from '@react-navigation/elements';
import { colors, MARGEN } from '../theme/tokens';

/** Base de cada pantalla: fondo, áreas seguras y desplazamiento que respeta el teclado */
export default function Pantalla({ children, fija = false }: {
  children: React.ReactNode;
  /** Sin desplazamiento propio, para las pantallas con FlatList */
  fija?: boolean;
}) {
  // Con encabezado (alto mayor que cero), el área superior ya está resuelta
  const altoEncabezado = useHeaderHeight();

  return (
    <SafeAreaView style={styles.fondo} edges={altoEncabezado > 0 ? ['left', 'right'] : ['top', 'left', 'right']}>
      {fija ? <>{children}</> : (
        <KeyboardAvoidingView style={styles.completa} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={altoEncabezado}>
          <ScrollView contentContainerStyle={styles.contenido} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

/** Bloque con los márgenes laterales de la pantalla */
export function Bloque({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.bloque, style]}>{children}</View>;
}

/** Banda blanca de borde a borde. Si cierra la pantalla llega hasta abajo. */
export function Banda({ children, final = false }: { children: React.ReactNode; final?: boolean }) {
  return <View style={[styles.banda, final && styles.bandaFinal]}>{children}</View>;
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colors.fondo },
  completa: { flex: 1 },
  contenido: { flexGrow: 1 },
  bloque: { paddingHorizontal: MARGEN, paddingTop: 12, paddingBottom: 28 },
  banda: { backgroundColor: colors.panel, paddingHorizontal: MARGEN, paddingTop: 28, paddingBottom: 32 },
  bandaFinal: { flexGrow: 1, paddingBottom: 48 },
});
