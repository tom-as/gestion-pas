/**
 * GestionEstadoCard — botones para hacer avanzar el estado de un siniestro
 * o reclamo (PATCH /:entidad/:id/estado). Solo para organizador y productor;
 * las transiciones disponibles son las mismas que en la web.
 */
import React from 'react';
import { View, Text, Pressable, ActivityIndicator, Alert, StyleSheet } from 'react-native';
import { colors, font, spacing, radius, touch } from '../theme/tokens';

export interface AccionEstado<E extends string> {
  label: string;
  estado: E;
  variante: 'primaria' | 'secundaria' | 'peligro';
  /** Si se define, se pide confirmación con este mensaje antes de aplicar */
  confirmacion?: string;
}

interface Props<E extends string> {
  acciones: AccionEstado<E>[];
  onCambiar: (estado: E) => void;
  isPending: boolean;
  /** Campos extra que acompañan el cambio (p. ej. N° de denuncia) */
  children?: React.ReactNode;
}

export default function GestionEstadoCard<E extends string>({
  acciones,
  onCambiar,
  isPending,
  children,
}: Props<E>) {
  if (acciones.length === 0) return null;

  const aplicar = (a: AccionEstado<E>) => {
    if (!a.confirmacion) return onCambiar(a.estado);
    Alert.alert(a.label, a.confirmacion, [
      { text: 'Cancelar', style: 'cancel' },
      { text: a.label, style: a.variante === 'peligro' ? 'destructive' : 'default', onPress: () => onCambiar(a.estado) },
    ]);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>GESTIÓN</Text>
      {children}
      <View style={styles.actions}>
        {acciones.map((a) => (
          <Pressable
            key={a.estado}
            onPress={() => aplicar(a)}
            disabled={isPending}
            accessibilityLabel={a.label}
            style={({ pressed }) => [
              styles.btn,
              styles[a.variante],
              (pressed || isPending) && { opacity: 0.6 },
            ]}
          >
            {isPending
              ? <ActivityIndicator color={a.variante === 'primaria' ? colors.bg : colors.textPrimary} />
              : <Text style={[styles.btnText, a.variante === 'primaria' && styles.btnTextPrimaria, a.variante === 'peligro' && styles.btnTextPeligro]}>{a.label}</Text>}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.base,
    marginBottom: spacing.sm,
  },
  title: {
    color: colors.textMuted,
    fontSize: font.xs,
    fontWeight: font.bold,
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  btn: {
    flexGrow: 1,
    minHeight: touch.min,
    paddingHorizontal: spacing.base,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaria: { backgroundColor: colors.accent },
  secundaria: { borderWidth: 1, borderColor: colors.accent },
  peligro: { borderWidth: 1, borderColor: colors.danger },
  btnText: { color: colors.textPrimary, fontSize: font.base, fontWeight: font.semibold },
  btnTextPrimaria: { color: colors.bg },
  btnTextPeligro: { color: colors.danger },
});
