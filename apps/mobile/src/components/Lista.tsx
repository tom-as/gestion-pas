import React from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import Boton from './Boton';
import Pantalla from './Pantalla';
import Texto from './Texto';
import { colors, MARGEN } from '../theme/tokens';

/** Fila de una lista: nombre y detalle a la izquierda, dato y estado a la derecha */
export function Fila({ titulo, detalle, derecha, onPress }: {
  titulo: string; detalle?: React.ReactNode; derecha?: React.ReactNode; onPress?: () => void;
}) {
  const contenido = (
    <>
      <View style={styles.izquierda}>
        <Texto variante="fila">{titulo}</Texto>
        {typeof detalle === 'string' ? <Texto variante="mut">{detalle}</Texto> : detalle}
      </View>
      {derecha ? <View style={styles.derecha}>{derecha}</View> : null}
    </>
  );
  if (!onPress) return <View style={styles.fila}>{contenido}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.fila, pressed && styles.presionada]}>
      {contenido}
    </Pressable>
  );
}

/** Pantalla de listado: título, acción, filtros y filas */
export default function PantallaLista<T extends { id: string }>({ titulo, bajada, accion, filtros, datos, fila, vacio, refrescar, refrescando = false }: {
  titulo: string;
  bajada?: React.ReactNode;
  accion?: { texto: string; onPress: () => void };
  filtros?: React.ReactNode;
  datos: T[];
  fila: (item: T) => React.ReactElement;
  vacio: string;
  refrescar?: () => void;
  refrescando?: boolean;
}) {
  return (
    <Pantalla fija>
      <FlatList
        data={datos}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => fila(item)}
        contentContainerStyle={styles.lista}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onRefresh={refrescar}
        refreshing={refrescando}
        ListHeaderComponent={
          <View style={styles.cabecera}>
            <View>
              <Texto variante="titulo">{titulo}</Texto>
              {bajada}
            </View>
            {accion && <Boton texto={accion.texto} onPress={accion.onPress} />}
            {filtros}
          </View>
        }
        ListEmptyComponent={<Texto variante="mut" style={styles.vacio}>{vacio}</Texto>}
      />
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  lista: { paddingHorizontal: MARGEN, paddingTop: 20, paddingBottom: 40 },
  cabecera: { gap: 18, marginBottom: 20 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 68, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.lineaFondo },
  presionada: { opacity: 0.6 },
  izquierda: { flex: 1 },
  derecha: { alignItems: 'flex-end' },
  vacio: { paddingVertical: 24, borderTopWidth: 1, borderTopColor: colors.lineaFondo },
});
