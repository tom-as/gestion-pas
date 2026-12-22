import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { importeCorto } from '../lib/format';
import { colors, fuente } from '../theme/tokens';
import Enlace from './Enlace';
import Texto from './Texto';

/* Los mismos gráficos que Reportes en la web: negro y grises para comparar, rojo para lo que necesita atención */

export type Tono = 'ink' | 'gris' | 'senal';
const COLOR: Record<Tono, string> = { ink: colors.ink, gris: colors.bordeCampo, senal: colors.senal };
export interface Serie { id: string; nombre: string; tono: Tono }
type Valores = Record<string, number>;

/** Marcas de un eje desde cero, en números redondos */
function marcas(maximo: number, entero = false): number[] {
  const bruto = Math.max(maximo, 1) / 4;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  let paso = [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= bruto) ?? bruto;
  if (entero) paso = Math.max(1, Math.ceil(paso));
  return Array.from({ length: Math.ceil(Math.max(maximo, 1) / paso) + 1 }, (_, i) => i * paso);
}

export function Grafico({ titulo, bajada, series, vacio, children }: {
  titulo: string; bajada: string; series?: Serie[]; vacio?: string | false; children: React.ReactNode;
}) {
  return (
    <View style={styles.grafico}>
      <Texto variante="subtitulo">{titulo}</Texto>
      <Texto variante="mut" style={styles.bajada}>{bajada}</Texto>
      {vacio ? <Texto variante="mut">{vacio}</Texto> : (
        <>
          {series && (
            <View style={styles.leyenda}>
              {series.map((s) => <View key={s.id} style={styles.item}><View style={[styles.muestra, { backgroundColor: COLOR[s.tono] }]} /><Texto>{s.nombre}</Texto></View>)}
            </View>
          )}
          {children}
        </>
      )}
    </View>
  );
}

/** Eje vertical con sus líneas; el contenido se dibuja encima */
function Plano({ alto, eje, formato, children }: { alto: number; eje: number[]; formato: (n: number) => string; children: React.ReactNode }) {
  const tope = eje[eje.length - 1];
  return (
    <View style={styles.plano}>
      <View style={{ height: alto }}>
        {/* Invisible: reserva el ancho del rótulo más largo */}
        {eje.map((m) => <Texto key={m} style={[styles.rotulo, styles.reserva]}>{formato(m)}</Texto>)}
        {eje.map((m) => <Texto key={`r${m}`} style={[styles.rotulo, styles.rotuloEje, { bottom: (m / tope) * alto - 9 }]}>{formato(m)}</Texto>)}
      </View>
      <View style={styles.crece}>
        {eje.map((m) => <View key={m} style={[styles.linea, { top: alto - (m / tope) * alto }, m === 0 && { backgroundColor: colors.bordeCampo }]} />)}
        {children}
      </View>
    </View>
  );
}

export interface Columna { id: string; rotulo: string; titulo: string; valores: Valores }

export function Columnas({ columnas, series, inicial, apiladas, entero, formato = String, formatoEje = formato }: {
  columnas: Columna[]; series: Serie[]; inicial: string; apiladas?: boolean; entero?: boolean; formato?: (n: number) => string; formatoEje?: (n: number) => string;
}) {
  const [elegida, setElegida] = useState(inicial);
  const ALTO = 200;
  const valores = (c: Columna) => series.map((s) => c.valores[s.id]);
  const eje = marcas(Math.max(...columnas.map((c) => (apiladas ? valores(c).reduce((a, b) => a + b, 0) : Math.max(...valores(c))))), entero);
  const tope = eje[eje.length - 1];
  const actual = columnas.find((c) => c.id === elegida) ?? columnas[columnas.length - 1];
  const paridad = columnas.findIndex((c) => c.id === actual.id) % 2;

  return (
    <View>
      <Plano alto={ALTO} eje={eje} formato={formatoEje}>
        <View style={styles.fila}>
          {columnas.map((c, i) => {
            const esta = c.id === actual.id;
            const visibles = apiladas ? series.filter((s) => c.valores[s.id] > 0) : series;
            return (
              <Pressable key={c.id} onPress={() => setElegida(c.id)} style={styles.crece} accessibilityRole="button" accessibilityState={{ selected: esta }}
                accessibilityLabel={`${c.titulo}: ${series.map((s) => `${s.nombre} ${formato(c.valores[s.id])}`).join(', ')}`}>
                <View style={[styles.columna, { height: ALTO }, esta && styles.elegida]}>
                  <View style={[styles.pila, !apiladas && styles.grupo]}>
                    {visibles.map((s, j) => (
                      <View key={s.id} style={[
                        { height: (c.valores[s.id] / tope) * ALTO, backgroundColor: COLOR[s.tono] },
                        apiladas ? j > 0 && styles.corte : styles.crece,
                        (!apiladas || j === visibles.length - 1) && styles.punta,
                      ]} />
                    ))}
                  </View>
                </View>
                <View style={styles.pie}>{i % 2 === paridad && <Texto style={[styles.rotulo, styles.rotuloPie, esta && styles.rotuloElegido]}>{c.rotulo}</Texto>}</View>
              </Pressable>
            );
          })}
        </View>
      </Plano>
      <View style={styles.detalle}>
        <Texto variante="negrita">{actual.titulo}</Texto>
        {series.map((s) => <Texto key={s.id}>{s.nombre}: <Texto variante="negrita">{formato(actual.valores[s.id])}</Texto></Texto>)}
      </View>
    </View>
  );
}

export function BarrasSeries({ filas, series }: { filas: { id: string; nombre: string; valores: Valores }[]; series: Serie[] }) {
  const maximo = Math.max(1, ...filas.flatMap((f) => series.map((s) => f.valores[s.id])));
  return (
    <View>
      {filas.map((f) => (
        <View key={f.id} style={styles.renglon}>
          <Texto>{f.nombre}</Texto>
          {series.map((s) => (
            <View key={s.id} style={styles.barra} accessible accessibilityLabel={`${s.nombre}: ${f.valores[s.id]}`}>
              <View style={[styles.barraLlena, { width: `${(f.valores[s.id] / maximo) * 88}%`, backgroundColor: COLOR[s.tono] }]} />
              <Texto variante="negrita" style={styles.valorBarra}>{f.valores[s.id]}</Texto>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export function BarrasPartes({ filas, series }: { filas: { id: string; nombre: string; valores: Valores }[]; series: Serie[] }) {
  return (
    <View>
      {filas.map((f) => {
        const total = series.reduce((n, s) => n + f.valores[s.id], 0);
        return (
          <View key={f.id} style={styles.renglon}>
            <View style={styles.fila}>
              <Texto style={styles.crece}>{f.nombre}</Texto>
              <Texto variante="negrita">{Math.round((f.valores[series[0].id] / total) * 100)}%</Texto>
            </View>
            <View style={styles.partes}>
              {series.filter((s) => f.valores[s.id] > 0).map((s) => <View key={s.id} style={[styles.parte, { flex: f.valores[s.id], backgroundColor: COLOR[s.tono] }]} />)}
            </View>
            <Texto variante="mut">{series.map((s) => `${f.valores[s.id]} ${s.nombre.toLowerCase()}`).join(', ')}</Texto>
          </View>
        );
      })}
    </View>
  );
}

/* Cuanto más oscura la celda, mayor el importe */
const NIVELES = ['#e8e8e8', '#bfc0c1', '#5b5d5f', colors.ink];

export function Matriz({ columnas, filas }: { columnas: string[]; filas: { nombre: string; importes: number[] }[] }) {
  const maximo = Math.max(1, ...filas.flatMap((f) => f.importes));
  return (
    <View>
      <View style={[styles.filaMatriz, { alignItems: 'flex-end', marginBottom: 6 }]}>
        <View style={styles.nombreMatriz} />
        {columnas.map((c) => <Texto key={c} style={[styles.rotulo, styles.cabeza]}>{c}</Texto>)}
      </View>
      {filas.map((f) => (
        <View key={f.nombre} style={styles.filaMatriz}>
          <Texto variante="negrita" style={[styles.nombreMatriz, styles.textoCelda]}>{f.nombre}</Texto>
          {f.importes.map((n, i) => {
            const nivel = n ? Math.min(3, Math.floor((n / maximo) * 4)) : -1;
            return (
              <View key={columnas[i]} style={[styles.celda, nivel >= 0 && { backgroundColor: NIVELES[nivel] }]} accessible accessibilityLabel={`${f.nombre}, ${columnas[i]}: ${importeCorto(n)}`}>
                <Texto variante={n ? 'negrita' : 'mut'} style={[styles.textoCelda, nivel >= 2 && { color: colors.panel }]}>{n ? importeCorto(n) : '—'}</Texto>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export interface Punto { id: string; x: number; y: number; tono: Tono; titulo: string; detalle: string; onPress: () => void }

export function Dispersion({ puntos, ejeX, ejeY }: { puntos: Punto[]; ejeX: string; ejeY: string }) {
  const [elegido, setElegido] = useState<string | null>(null);
  const ALTO = 220;
  const marcasX = marcas(Math.max(...puntos.map((p) => p.x)));
  const marcasY = marcas(Math.max(...puntos.map((p) => p.y)));
  const [topeX, topeY] = [marcasX[marcasX.length - 1], marcasY[marcasY.length - 1]];
  const actual = puntos.find((p) => p.id === elegido);

  return (
    <View>
      <Texto style={[styles.rotulo, { marginBottom: 14 }]}>{ejeY}</Texto>
      <View style={{ marginRight: 22 }}>
        <Plano alto={ALTO} eje={marcasY} formato={importeCorto}>
          <View style={{ height: ALTO }}>
            {puntos.map((p) => (
              <Pressable key={p.id} onPress={() => setElegido(p.id)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${p.titulo}. ${p.detalle}`}
                style={[styles.punto, { left: `${(p.x / topeX) * 100}%`, bottom: (p.y / topeY) * ALTO - 14 }, p.id === elegido && { zIndex: 1 }]}>
                <View style={[styles.marca, { backgroundColor: COLOR[p.tono] }, p.id === elegido && styles.marcaElegida]} />
              </Pressable>
            ))}
          </View>
          <View style={styles.pie}>
            {marcasX.map((m, i) => i % 2 === 0 && <Texto key={m} style={[styles.rotulo, styles.rotuloX, { left: `${(m / topeX) * 100}%` }]}>{importeCorto(m)}</Texto>)}
          </View>
          <Texto style={[styles.rotulo, { textAlign: 'right' }]}>{ejeX}</Texto>
        </Plano>
      </View>
      <View style={styles.detalle}>
        {actual ? (
          <>
            <Texto variante="negrita">{actual.titulo}</Texto>
            <Texto>{actual.detalle}</Texto>
            <Enlace onPress={actual.onPress}>Ver póliza</Enlace>
          </>
        ) : <Texto variante="mut">Tocá un punto para ver la póliza.</Texto>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grafico: { marginBottom: 44 },
  bajada: { marginTop: 2, marginBottom: 12 },
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 4, marginBottom: 20 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  muestra: { width: 12, height: 12, borderRadius: 3 },
  crece: { flex: 1 },
  fila: { flexDirection: 'row' },
  plano: { flexDirection: 'row', gap: 8, marginTop: 8 },
  rotulo: { fontSize: 13, lineHeight: 18, color: colors.mut },
  reserva: { opacity: 0, height: 0 },
  rotuloEje: { position: 'absolute', right: 0 },
  linea: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: colors.suave },
  columna: { justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 1.5 },
  elegida: { backgroundColor: colors.suave },
  pila: { width: '100%', maxWidth: 24, flexDirection: 'column-reverse' },
  grupo: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  corte: { borderBottomWidth: 2, borderBottomColor: colors.panel },
  punta: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  pie: { height: 20, marginTop: 6 },
  rotuloPie: { position: 'absolute', left: -14, right: -14, textAlign: 'center' },
  rotuloElegido: { color: colors.ink, fontFamily: fuente.black },
  rotuloX: { position: 'absolute', width: 70, marginLeft: -35, textAlign: 'center' },
  detalle: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.linea },
  renglon: { paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.linea },
  barra: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  barraLlena: { height: 14, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  valorBarra: { fontSize: 14, lineHeight: 17 },
  partes: { flexDirection: 'row', gap: 2, marginVertical: 8 },
  parte: { height: 12, borderRadius: 3 },
  filaMatriz: { flexDirection: 'row', gap: 2, marginBottom: 2 },
  nombreMatriz: { width: '23%', alignSelf: 'center' },
  cabeza: { flex: 1, textAlign: 'center', fontSize: 12, lineHeight: 15 },
  celda: { flex: 1, height: 54, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5f6f7' },
  textoCelda: { fontSize: 13, lineHeight: 17 },
  punto: { position: 'absolute', width: 28, height: 28, marginLeft: -14, alignItems: 'center', justifyContent: 'center' },
  marca: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: colors.panel },
  marcaElegida: { width: 22, height: 22, borderRadius: 11 },
});
