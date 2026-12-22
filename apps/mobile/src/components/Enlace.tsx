import React from 'react';
import Texto, { type Variante } from './Texto';

/** Texto subrayado que abre otra pantalla. Puede ir dentro de otro Texto. */
export default function Enlace({ onPress, variante = 'negrita', children }: { onPress: () => void; variante?: Variante; children: React.ReactNode }) {
  return <Texto variante={variante} accessibilityRole="link" onPress={onPress} suppressHighlighting style={{ textDecorationLine: 'underline' }}>{children}</Texto>;
}
