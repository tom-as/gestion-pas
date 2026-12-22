import React from 'react';
import { StyleSheet, View } from 'react-native';
import Enlace from './Enlace';
import Texto from './Texto';

/** Rótulo, valor y, si se puede abrir, a dónde lleva */
export type Dato = [string, string | null | undefined, (() => void)?];

/** Pares rótulo y valor, de a dos por renglón. Los vacíos se muestran con un guion. */
export default function Datos({ items, columnas = 2 }: { items: Dato[]; columnas?: 1 | 2 }) {
  return (
    <View style={styles.grilla}>
      {items.map(([rotulo, valor, abrir]) => (
        <View key={rotulo} style={{ width: columnas === 1 ? '100%' : '50%', paddingRight: 12 }}>
          <Texto variante="mut">{rotulo}</Texto>
          {valor && abrir ? <Enlace onPress={abrir}>{valor}</Enlace> : <Texto variante="negrita">{valor || '—'}</Texto>}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ grilla: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 } });
