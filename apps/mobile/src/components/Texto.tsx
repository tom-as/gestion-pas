import React from 'react';
import { StyleSheet, Text as TextoRN, type TextProps } from 'react-native';
import { colors, fuente } from '../theme/tokens';

const estilos = StyleSheet.create({
  normal:    { fontFamily: fuente.normal,  fontSize: 16, lineHeight: 23, color: colors.ink },
  mut:       { fontFamily: fuente.normal,  fontSize: 15, lineHeight: 21, color: colors.mut },
  negrita:   { fontFamily: fuente.negrita, fontSize: 16, lineHeight: 23, color: colors.ink },
  alerta:    { fontFamily: fuente.negrita, fontSize: 15, lineHeight: 21, color: colors.alerta },
  /** Nombre de cada fila de una lista */
  fila:      { fontFamily: fuente.black,   fontSize: 18, lineHeight: 24, color: colors.ink },
  subtitulo: { fontFamily: fuente.black,   fontSize: 20, lineHeight: 26, color: colors.ink },
  titulo:    { fontFamily: fuente.black,   fontSize: 40, lineHeight: 42, letterSpacing: -1, color: colors.ink },
  cifra:     { fontFamily: fuente.black,   fontSize: 42, lineHeight: 50, letterSpacing: -1.2, color: colors.ink },
});

export type Variante = keyof typeof estilos;

/** Único componente de texto de la app: garantiza la tipografía en todas las pantallas */
export default function Texto({ variante = 'normal', style, ...props }: TextProps & { variante?: Variante }) {
  const esTitulo = variante === 'titulo' || variante === 'subtitulo';
  return <TextoRN accessibilityRole={esTitulo ? 'header' : undefined} maxFontSizeMultiplier={1.4} {...props} style={[estilos[variante], style]} />;
}
