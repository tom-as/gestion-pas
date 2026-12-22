import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Texto from './Texto';

/** Aviso de que el listado muestra lo de un solo asegurado, con la salida */
export default function FiltroAsegurado({ nombre, onQuitar }: { nombre?: string; onQuitar: () => void }) {
  return (
    <View style={styles.fila}>
      <Texto>Solo de {nombre ?? 'este asegurado'}</Texto>
      <Pressable onPress={onQuitar} accessibilityRole="button" style={styles.quitar}>
        <Texto variante="negrita" style={styles.enlace}>Ver todos</Texto>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, marginTop: 6 },
  quitar: { minHeight: 44, justifyContent: 'center' },
  enlace: { textDecorationLine: 'underline' },
});
