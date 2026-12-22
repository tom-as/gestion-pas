import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { EstadoPoliza, EstadoReclamo, EstadoSiniestro, UserRole } from '@gestion-pas/types';
import api from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import { etiqueta, nombreBien } from '../../lib/etiquetas';
import { diasHasta, enDias } from '../../lib/fechas';
import { formatDate, formatImporte } from '../../lib/format';
import GraficosReportes from '../../components/GraficosReportes';
import LoadingState from '../../components/LoadingState';
import Pantalla, { Banda, Bloque } from '../../components/Pantalla';
import Texto from '../../components/Texto';
import { colors } from '../../theme/tokens';

const MAX_FILAS = 8;

function Indicador({ rotulo, valor, alerta }: { rotulo: string; valor?: number; alerta?: boolean }) {
  const resaltar = !!alerta && !!valor;
  return (
    <View style={styles.indicador}>
      <View style={[styles.indicadorLinea, resaltar && { borderTopColor: colors.alerta }]}>
        <Texto variante="mut">{rotulo}</Texto>
        <Texto variante="cifra" style={resaltar && { color: colors.alerta }}>{valor ?? '—'}</Texto>
      </View>
    </View>
  );
}

function Seccion({ titulo, total, vacio, children }: { titulo: string; total: number; vacio: string; children: React.ReactNode }) {
  return (
    <View style={styles.seccion}>
      <Texto variante="subtitulo" style={styles.seccionTitulo}>{titulo}</Texto>
      {total === 0 ? <Texto variante="mut">{vacio}</Texto> : children}
      {total > MAX_FILAS && <Texto variante="mut" style={styles.resto}>Y {total - MAX_FILAS} más en la versión web.</Texto>}
    </View>
  );
}

function Renglon({ titulo, detalle, dato, nota, alerta, onPress }: { titulo: string; detalle?: string; dato?: string; nota?: string; alerta?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.renglon, pressed && { opacity: 0.6 }]}>
      <View style={styles.crece}>
        <Texto variante="negrita">{titulo}</Texto>
        {detalle ? <Texto variante="mut">{detalle}</Texto> : null}
      </View>
      <View style={styles.derecha}>
        {dato ? <Texto variante="negrita">{dato}</Texto> : null}
        {nota ? <Texto variante={alerta ? 'alerta' : 'mut'}>{nota}</Texto> : null}
      </View>
    </Pressable>
  );
}

export function ReportesScreen({ navigation }: any) {
  const { user } = useAuth();
  const isOrganizador = user?.perfil === UserRole.ORGANIZADOR;

  const { data: cartera, isLoading: loadingCartera } = useQuery<any>({
    queryKey: ['r-cartera'],
    queryFn: () => api.get('/reportes/cartera-asegurados').then((r) => r.data),
  });
  const { data: polizasData } = useQuery<any>({
    queryKey: ['r-polizas-activas'],
    queryFn: () => api.get(`/reportes/polizas?estado=${EstadoPoliza.ACTIVA}`).then((r) => r.data),
  });
  const { data: siniestrosData } = useQuery<any>({
    queryKey: ['r-siniestros-abiertos'],
    queryFn: () => api.get(`/reportes/siniestros?estado=${EstadoSiniestro.ABIERTO}`).then((r) => r.data),
  });
  const { data: reclamosData } = useQuery<any>({
    queryKey: ['r-reclamos-abiertos'],
    queryFn: () => api.get(`/reportes/reclamos?estado=${EstadoReclamo.ABIERTO}`).then((r) => r.data),
  });
  const { data: vencimientosRaw } = useQuery<any>({
    queryKey: ['r-vencimientos'],
    queryFn: () => api.get('/reportes/vencimientos-proximos?dias=30').then((r) => r.data),
  });
  const { data: polizasPorVencer } = useQuery<any>({
    queryKey: ['r-polizas-vencer'],
    queryFn: () => api.get('/reportes/polizas?vencenEnDias=30').then((r) => r.data),
  });
  const { data: comisiones } = useQuery<any>({
    queryKey: ['r-comisiones'],
    queryFn: () => api.get('/reportes/comisiones').then((r) => r.data),
    enabled: isOrganizador,
  });
  const { data: incompletos } = useQuery<any>({
    queryKey: ['r-incompletos'],
    queryFn: () => api.get('/reportes/datos-incompletos').then((r) => r.data),
  });

  if (loadingCartera) return <LoadingState />;

  const cuotas: any[] = vencimientosRaw?.cuotas ?? [];
  const porVencer: any[] = polizasPorVencer?.polizas ?? [];
  const bienes: any[] = incompletos?.bienes ?? [];
  const productores: any[] = [...(comisiones?.productores ?? [])].sort((a, b) => b.totalImporteCuotasMes - a.totalImporteCuotasMes);
  const mayor = productores[0]?.totalImporteCuotasMes || 1;

  return (
    <Pantalla>
      <Bloque>
        <Texto variante="titulo" style={styles.titulo}>Reportes</Texto>
        <View style={styles.indicadores}>
          <Indicador rotulo="Asegurados" valor={cartera?.total} />
          <Indicador rotulo="Pólizas activas" valor={polizasData?.total} />
          <Indicador rotulo="Siniestros abiertos" valor={siniestrosData?.total} alerta />
          <Indicador rotulo="Reclamos abiertos" valor={reclamosData?.total} alerta />
        </View>
      </Bloque>

      <Banda final>
        <GraficosReportes navigation={navigation} />
        <Seccion titulo="Cuotas que vencen en 30 días" total={cuotas.length} vacio="Ninguna cuota vence en los próximos 30 días.">
          {cuotas.slice(0, MAX_FILAS).map((c) => {
            const dias = diasHasta(c.fechaVencimiento);
            return <Renglon key={c.id} titulo={c.poliza?.asegurado ?? '—'} detalle={c.poliza?.numeroPoliza} dato={formatImporte(c.importe)} nota={enDias(dias)} alerta={dias <= 7} onPress={() => navigation.push('PolizaDetail', { polizaId: c.poliza.id })} />;
          })}
        </Seccion>

        <Seccion titulo="Pólizas por vencer en 30 días" total={porVencer.length} vacio="Ninguna póliza termina en los próximos 30 días.">
          {porVencer.slice(0, MAX_FILAS).map((p) => <Renglon key={p.id} titulo={p.numeroPoliza} detalle={p.asegurado?.nombre} dato={formatDate(p.vigenciaFin)} onPress={() => navigation.push('PolizaDetail', { polizaId: p.id })} />)}
        </Seccion>

        <Seccion titulo="Bienes con datos incompletos" total={bienes.length} vacio="Todos los bienes tienen sus datos completos.">
          {bienes.slice(0, MAX_FILAS).map((b) => (
            <Renglon key={b.id} titulo={nombreBien(b)} detalle={b.asegurado?.nombre} alerta onPress={() => navigation.push('BienDetail', { bienId: b.id })}
              nota={b.camposFaltantes?.length ? `Falta ${b.camposFaltantes.map((c: string) => etiqueta(c).toLowerCase()).join(', ')}` : undefined} />
          ))}
        </Seccion>

        {isOrganizador && (
          <Seccion titulo="Volumen mensual por productor" total={productores.length} vacio="Sin datos de volumen.">
            {productores.slice(0, MAX_FILAS).map((p) => (
              <View key={p.id} style={styles.productor}>
                <View style={styles.entre}>
                  <Texto style={styles.crece}>{p.nombre}</Texto>
                  <Texto variante="negrita">{formatImporte(p.totalImporteCuotasMes)}</Texto>
                </View>
                <View style={styles.barra}><View style={[styles.avance, { width: `${(p.totalImporteCuotasMes / mayor) * 100}%` }]} /></View>
              </View>
            ))}
          </Seccion>
        )}
      </Banda>
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  titulo: { marginBottom: 24 },
  indicadores: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -8, rowGap: 18 },
  indicador: { width: '50%', paddingHorizontal: 8 },
  indicadorLinea: { borderTopWidth: 3, borderTopColor: colors.ink, paddingTop: 8 },
  seccion: { marginBottom: 34 },
  seccionTitulo: { marginBottom: 12 },
  resto: { marginTop: 12 },
  renglon: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.linea },
  crece: { flex: 1 },
  derecha: { alignItems: 'flex-end', maxWidth: '50%' },
  productor: { paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.linea },
  entre: { flexDirection: 'row', gap: 16 },
  barra: { height: 8, backgroundColor: colors.suave, marginTop: 8 },
  avance: { height: '100%', backgroundColor: colors.ink },
});
