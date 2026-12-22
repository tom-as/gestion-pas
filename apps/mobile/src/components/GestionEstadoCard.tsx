import React from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import Boton from './Boton';

export interface AccionEstado<E extends string> {
  label: string;
  estado: E;
  variante: 'primario' | 'peligro';
  /** Si se define, se pide confirmación con este mensaje antes de aplicar */
  confirmacion?: string;
}

interface Props<E extends string> {
  acciones: AccionEstado<E>[];
  onCambiar: (estado: E) => void;
  isPending: boolean;
  /** Campos que acompañan el cambio, como el número de denuncia */
  children?: React.ReactNode;
}

/**
 * Botones para hacer avanzar un siniestro o reclamo (PATCH /:entidad/:id/estado).
 * Solo para organizador y productor, con las mismas transiciones que la web.
 */
export default function GestionEstadoCard<E extends string>({ acciones, onCambiar, isPending, children }: Props<E>) {
  if (acciones.length === 0) return null;

  const aplicar = (a: AccionEstado<E>) => {
    if (!a.confirmacion) return onCambiar(a.estado);
    Alert.alert(a.label, a.confirmacion, [
      { text: 'Cancelar', style: 'cancel' },
      { text: a.label, style: a.variante === 'peligro' ? 'destructive' : 'default', onPress: () => onCambiar(a.estado) },
    ]);
  };

  return (
    <View style={styles.contenedor}>
      {children}
      <View style={styles.acciones}>
        {acciones.map((a) => <Boton key={a.estado} texto={a.label} variante={a.variante} cargando={isPending} onPress={() => aplicar(a)} />)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ contenedor: { marginTop: 28 }, acciones: { gap: 10 } });
