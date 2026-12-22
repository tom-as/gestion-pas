import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { EstadoSiniestro } from '@gestion-pas/types';
import api from '../../lib/api';
import { etiqueta } from '../../lib/etiquetas';
import { diasHasta, partesFecha } from '../../lib/fechas';
import { formatImporte } from '../../lib/format';
import ErrorState from '../../components/ErrorState';
import { PasosResumen } from '../../components/Estado';
import { Fila } from '../../components/Lista';
import LoadingState from '../../components/LoadingState';
import Pantalla, { Banda, Bloque } from '../../components/Pantalla';
import Texto from '../../components/Texto';
import { colors } from '../../theme/tokens';

const DIAS_VENCIMIENTO = 30;
const MAX_TRAMITES = 6;
const enCurso = (s: any) => s.estado === EstadoSiniestro.ABIERTO || s.estado === EstadoSiniestro.EN_GESTION;
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

function tituloSiniestros(siniestros: any[]): string {
  const abiertos = siniestros.filter((s) => s.estado === EstadoSiniestro.ABIERTO).length;
  if (abiertos > 0) return plural(abiertos, 'siniestro abierto', 'siniestros abiertos');
  const gestion = siniestros.filter(enCurso).length;
  if (gestion > 0) return plural(gestion, 'siniestro en gestión', 'siniestros en gestión');
  return 'Sin siniestros abiertos';
}

/** Inicio del organizador: lo que hay que atender primero, el volumen y lo que está por vencer */
export default function DashboardScreen({ navigation }: any) {
  const siniestros = useQuery<any[]>({ queryKey: ['siniestros'], queryFn: () => api.get('/siniestros').then((r) => r.data) });
  const volumen = useQuery<any>({ queryKey: ['r-comisiones'], queryFn: () => api.get('/reportes/comisiones').then((r) => r.data) });
  const vencimientos = useQuery<any>({
    queryKey: ['r-vencimientos'],
    queryFn: () => api.get(`/reportes/vencimientos-proximos?dias=${DIAS_VENCIMIENTO}`).then((r) => r.data),
  });

  if (siniestros.isLoading) return <LoadingState />;
  if (!siniestros.data) return <ErrorState message="No se pudieron cargar los datos. Revisá la conexión." />;

  // Primero los que nadie tomó; dentro de cada estado, el más reciente
  const lista = siniestros.data.filter(enCurso).sort((a, b) =>
    Number(b.estado === EstadoSiniestro.ABIERTO) - Number(a.estado === EstadoSiniestro.ABIERTO)
    || String(b.fechaOcurrencia).localeCompare(String(a.fechaOcurrencia)));
  const total = (volumen.data?.productores ?? []).reduce((s: number, p: any) => s + p.totalImporteCuotasMes, 0);
  const cuotas: any[] = vencimientos.data?.cuotas ?? [];

  const abrir = (pestania: string, pantalla: string, params: object) =>
    navigation.navigate(pestania, { screen: pantalla, params, initial: false });

  return (
    <Pantalla>
      <Bloque style={styles.arriba}>
        <Texto variante="titulo" style={styles.titulo}>{tituloSiniestros(siniestros.data)}</Texto>
        {lista.slice(0, MAX_TRAMITES).map((s) => (
          <Fila key={s.id} titulo={etiqueta(s.tipo)} detalle={s.asegurado?.nombre} derecha={<PasosResumen estado={s.estado} />}
            onPress={() => abrir('Siniestros', 'SiniestroDetail', { siniestroId: s.id })} />
        ))}
        {lista.length > MAX_TRAMITES && (
          <Fila titulo={`Ver los ${lista.length} siniestros en curso`} onPress={() => navigation.navigate('Siniestros')} />
        )}
      </Bloque>

      <Banda final>
        <View style={styles.volumen}>
          <Texto>Volumen mensual</Texto>
          <Texto variante="titulo" style={styles.importe}>{volumen.data ? formatImporte(total) : '—'}</Texto>
        </View>

        <Texto variante="subtitulo" style={styles.subtitulo}>Vencen en {DIAS_VENCIMIENTO} días</Texto>
        {vencimientos.data && cuotas.length === 0 && <Texto variante="mut">Ninguna cuota vence en los próximos {DIAS_VENCIMIENTO} días.</Texto>}
        {cuotas.map((c) => {
          const { dia, mes } = partesFecha(c.fechaVencimiento);
          const urgente = diasHasta(c.fechaVencimiento) <= 7;
          return (
            <Pressable key={c.id} accessibilityRole="button" style={({ pressed }) => [styles.vencimiento, pressed && { opacity: 0.6 }]}
              onPress={() => abrir('Polizas', 'PolizaDetail', { polizaId: c.poliza.id })}>
              <Texto variante="fila" style={[styles.fecha, urgente && { color: colors.alerta }]}>{dia} {mes}</Texto>
              <Texto style={styles.nombre}>{c.poliza.asegurado ?? c.poliza.numeroPoliza}</Texto>
              <Texto variante="negrita">{formatImporte(c.importe)}</Texto>
            </Pressable>
          );
        })}
      </Banda>
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  arriba: { paddingTop: 28 },
  titulo: { marginBottom: 24, maxWidth: 300 },
  volumen: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 16, marginBottom: 20 },
  importe: { fontSize: 32, lineHeight: 40 },
  subtitulo: { marginBottom: 14 },
  vencimiento: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.linea },
  fecha: { width: 66 },
  nombre: { flex: 1 },
});
