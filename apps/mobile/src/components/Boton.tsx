import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Texto from './Texto';
import { colors, TOQUE } from '../theme/tokens';

interface Props {
  texto: string;
  onPress: () => void;
  variante?: 'primario' | 'secundario' | 'peligro';
  cargando?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export default function Boton({ texto, onPress, variante = 'primario', cargando = false, disabled = false, style }: Props) {
  const color = variante === 'primario' ? colors.sobreInk : variante === 'peligro' ? colors.alerta : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || cargando}
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityState={{ disabled: disabled || cargando, busy: cargando }}
      style={({ pressed }) => [styles.boton, styles[variante], (pressed || disabled || cargando) && styles.atenuado, style]}
    >
      {cargando ? <ActivityIndicator color={color} /> : <Texto variante="negrita" style={{ color, textAlign: 'center' }}>{texto}</Texto>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  boton: { minHeight: TOQUE + 4, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  primario: { backgroundColor: colors.ink, borderColor: colors.ink },
  secundario: { borderColor: colors.ink },
  peligro: { borderColor: colors.alerta },
  atenuado: { opacity: 0.6 },
});
