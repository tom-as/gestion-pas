import React, { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Texto from './Texto';
import { colors, fuente, MARGEN, TOQUE } from '../theme/tokens';

/** Rótulo, control y error */
export function Campo({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <View style={styles.campo}>
      <Texto variante="negrita" style={styles.rotulo}>{label}</Texto>
      {children}
      {error ? <Texto variante="alerta" style={styles.error} accessibilityLiveRegion="polite">{error}</Texto> : null}
    </View>
  );
}

export function Entrada({ conError, style, ...props }: TextInputProps & { conError?: boolean }) {
  const [activa, setActiva] = useState(false);
  return (
    <TextInput
      placeholderTextColor={colors.mut}
      selectionColor={colors.senal}
      maxFontSizeMultiplier={1.4}
      {...props}
      onFocus={(e) => { setActiva(true); props.onFocus?.(e); }}
      onBlur={(e) => { setActiva(false); props.onBlur?.(e); }}
      style={[styles.entrada, props.multiline && styles.multilinea, activa && styles.activa, conError && styles.conError, style]}
    />
  );
}

const aTexto = (iso?: string) => (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('/') : iso ?? '');

/** Fecha escrita como dd/mm/aaaa; el formulario la recibe como la espera la API (aaaa-mm-dd) */
export function EntradaFecha({ value, onChange, conError, accessibilityLabel }: { value?: string; onChange: (iso: string) => void; conError?: boolean; accessibilityLabel?: string }) {
  const [texto, setTexto] = useState(aTexto(value));

  function escribir(nuevo: string) {
    const n = nuevo.replace(/\D/g, '').slice(0, 8);
    const visible = [n.slice(0, 2), n.slice(2, 4), n.slice(4)].filter(Boolean).join('/');
    setTexto(visible);
    onChange(n.length === 8 ? `${n.slice(4)}-${n.slice(2, 4)}-${n.slice(0, 2)}` : visible);
  }

  return <Entrada accessibilityLabel={accessibilityLabel} value={texto} onChangeText={escribir} conError={conError} placeholder="dd/mm/aaaa" keyboardType="number-pad" maxLength={10} />;
}

/** Fecha completa y existente (rechaza 31/02) */
export function esFechaValida(iso: string | undefined): boolean {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [a, m, d] = iso.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

export interface Opcion { id: string; texto: string }

/** Lista desplegable: abre las opciones en una hoja desde abajo */
export function Selector({ titulo, opciones, value, onChange, conError, vacio = 'No hay opciones.', opcional = false }: {
  titulo: string;
  opciones: Opcion[];
  value?: string;
  onChange: (id: string) => void;
  conError?: boolean;
  vacio?: string;
  /** Permite dejarlo sin elegir */
  opcional?: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const insets = useSafeAreaInsets();
  const elegida = opciones.find((o) => o.id === value);
  const lista = opcional ? [{ id: '', texto: 'Sin especificar' }, ...opciones] : opciones;

  return (
    <>
      <Pressable onPress={() => setAbierto(true)} accessibilityRole="button" accessibilityLabel={`${titulo}: ${elegida?.texto ?? 'sin elegir'}`}
        style={[styles.entrada, styles.selector, conError && styles.conError]}>
        <Texto style={[styles.selectorTexto, !elegida && { color: colors.mut }]} numberOfLines={1}>{elegida?.texto ?? 'Seleccionar…'}</Texto>
        <Ionicons name="chevron-down" size={18} color={colors.ink} />
      </Pressable>

      <Modal visible={abierto} transparent animationType="slide" onRequestClose={() => setAbierto(false)}>
        <View style={styles.velo}>
          <Pressable style={styles.veloCierre} onPress={() => setAbierto(false)} accessibilityLabel="Cerrar" />
          <View style={[styles.hoja, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.hojaTitulo}>
              <Texto variante="subtitulo" style={styles.selectorTexto}>{titulo}</Texto>
              <Pressable onPress={() => setAbierto(false)} accessibilityRole="button" accessibilityLabel="Cerrar" style={styles.cerrar}>
                <Ionicons name="close" size={24} color={colors.ink} />
              </Pressable>
            </View>
            <FlatList
              data={lista}
              keyExtractor={(o) => o.id}
              ListEmptyComponent={<Texto variante="mut" style={styles.vacio}>{vacio}</Texto>}
              renderItem={({ item }) => {
                const marcada = item.id === (value ?? '');
                return (
                  <Pressable onPress={() => { onChange(item.id); setAbierto(false); }} accessibilityRole="button" accessibilityState={{ selected: marcada }}
                    style={({ pressed }) => [styles.opcion, pressed && { backgroundColor: colors.suave }]}>
                    <Texto variante={marcada ? 'negrita' : 'normal'} style={styles.selectorTexto}>{item.texto}</Texto>
                    {marcada && <Ionicons name="checkmark" size={22} color={colors.ink} />}
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

/** Opciones cortas a la vista: una sola activa */
export function Chips<T extends string>({ opciones, value, onChange }: { opciones: { id: T; texto: string }[]; value: T; onChange: (id: T) => void }) {
  return (
    <View style={styles.chips}>
      {opciones.map((o) => {
        const activa = o.id === value;
        return (
          <Pressable key={o.id} onPress={() => onChange(o.id)} accessibilityRole="button" accessibilityState={{ selected: activa }}
            style={[styles.chip, activa && styles.chipActiva]}>
            <Texto variante="negrita" style={[styles.chipTexto, activa && { color: colors.sobreInk }]}>{o.texto}</Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Aviso({ children }: { children: string }) {
  return <View style={styles.aviso} accessibilityRole="alert"><Texto variante="alerta">{children}</Texto></View>;
}

const styles = StyleSheet.create({
  campo: { marginBottom: 18 },
  rotulo: { fontSize: 15, lineHeight: 21, marginBottom: 6 },
  error: { marginTop: 5 },
  entrada: {
    minHeight: TOQUE, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1.5, borderRadius: 8,
    borderColor: colors.bordeCampo, backgroundColor: colors.panel, color: colors.ink, fontFamily: fuente.normal, fontSize: 16,
  },
  multilinea: { minHeight: 104, paddingTop: 12, textAlignVertical: 'top' },
  activa: { borderColor: colors.ink, borderWidth: 2 },
  conError: { borderColor: colors.alerta },
  selector: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  selectorTexto: { flex: 1 },
  velo: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.velo },
  veloCierre: { flex: 1, minHeight: 80 },
  hoja: { maxHeight: '75%', backgroundColor: colors.panel, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  hojaTitulo: { flexDirection: 'row', alignItems: 'center', paddingLeft: MARGEN, paddingRight: 8, paddingVertical: 10 },
  cerrar: { width: TOQUE, height: TOQUE, alignItems: 'center', justifyContent: 'center' },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: MARGEN, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.linea },
  vacio: { padding: MARGEN },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 8, borderWidth: 1.5, borderColor: colors.bordeCampo },
  chipActiva: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipTexto: { fontSize: 15, lineHeight: 20 },
  aviso: { borderWidth: 1.5, borderColor: colors.alerta, borderRadius: 8, padding: 14, marginBottom: 18 },
});
