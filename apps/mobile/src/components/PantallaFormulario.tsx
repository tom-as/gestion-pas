import React from 'react';
import { StyleSheet } from 'react-native';
import Boton from './Boton';
import { Aviso } from './Formulario';
import Pantalla, { Banda, Bloque } from './Pantalla';
import Texto from './Texto';

/** Pantalla de alta: título, campos sobre blanco, error del servidor y botón */
export default function PantallaFormulario({ titulo, boton, error, enviando, onEnviar, children }: {
  titulo: string; boton: string; error: string | null; enviando: boolean; onEnviar: () => void; children: React.ReactNode;
}) {
  return (
    <Pantalla>
      <Bloque style={styles.cabecera}><Texto variante="titulo">{titulo}</Texto></Bloque>
      <Banda final>
        {children}
        {error && <Aviso>{error}</Aviso>}
        <Boton texto={boton} onPress={onEnviar} cargando={enviando} style={styles.boton} />
      </Banda>
    </Pantalla>
  );
}

const styles = StyleSheet.create({ cabecera: { paddingBottom: 24 }, boton: { marginTop: 6 } });
