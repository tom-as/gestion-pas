import React from 'react';
import { StyleSheet, View } from 'react-native';
import Texto from './Texto';

/** Pares rótulo y valor, de a dos por renglón. Los vacíos se muestran con un guion. */
export default function Datos({ items, columnas = 2 }: { items: [string, string | null | undefined][]; columnas?: 1 | 2 }) {
  return (
    <View style={styles.grilla}>
      {items.map(([rotulo, valor]) => (
        <View key={rotulo} style={{ width: columnas === 1 ? '100%' : '50%', paddingRight: 12 }}>
          <Texto variante="mut">{rotulo}</Texto>
          <Texto variante="negrita">{valor || '—'}</Texto>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ grilla: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 } });
